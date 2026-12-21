import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'

import { expect, Locator, Page } from '@playwright/test'

import { clickAndWaitForWindowClose, holdAndWaitForWindowClose } from '../utils/requestWindow'
import { BasePage } from './basePage'

/** What the app was told when one of its requests settled. */
export type DappRequestOutcome =
  | { status: 'resolved'; result: unknown }
  | { status: 'rejected'; code: number; message: string }

/** Fails unless the request was approved, and returns what the app got. */
export const expectRequestResolved = (requestName: string, outcome: DappRequestOutcome) => {
  expect(outcome.status, `${requestName}: ${JSON.stringify(outcome)}`).toBe('resolved')

  return outcome.status === 'resolved' ? outcome.result : undefined
}

/** Fails unless the app was told that the user refused the request. */
export const expectUserRejected = (requestName: string, outcome: DappRequestOutcome) => {
  expect(outcome, requestName).toMatchObject({
    status: 'rejected',
    code: mainConstants.dappErrorCodes.userRejected
  })
}

/** The params of a request: a list for most methods, an object for a few such as `wallet_watchAsset`. */
type DappRequestParams = unknown[] | Record<string, unknown>

type DappRequest = { id: string; method: string; params: DappRequestParams }

/** The name the wallet shows for an app that is not in its catalog, taken from the page title. */
export const STUB_DAPP_NAME = 'Ambire e2e app'
const STUB_DAPP_HTML = `<!doctype html><html><head><title>${STUB_DAPP_NAME}</title></head><body></body></html>`

export const CONNECT_REQUEST_ID = 'connect'
const SWITCH_NETWORK_REQUEST_ID = 'switch-network'
const PROVIDER_INJECTION_TIMEOUT = 10000
const REQUEST_WINDOW_TIMEOUT = 15000
const REQUEST_OUTCOME_TIMEOUT = 30000
// The connect button stays disabled while the dApp security check is loading
const DAPP_SECURITY_CHECK_TIMEOUT = 30000

/**
 * A blank app page that talks to the wallet only through `window.ethereum`, so a test can send
 * any request, from any account, and read back exactly what the app was told.
 */
export class StubDappPage extends BasePage {
  dappPage: Page

  /**
   * Opens the app in its own tab, leaving the extension tab free for wallet actions. The app runs
   * on `siteUrl`, which is a site the wallet already trusts unless a test passes another one.
   */
  async open(siteUrl: string = mainConstants.urls.stubDapp) {
    await this.context.route(siteUrl, (route) =>
      route.fulfill({ contentType: 'text/html', body: STUB_DAPP_HTML })
    )

    this.dappPage = await this.context.newPage()
    await this.dappPage.goto(siteUrl)
    await this.dappPage.waitForFunction(() => Boolean((window as any).ethereum), undefined, {
      timeout: PROVIDER_INJECTION_TIMEOUT
    })
    await this.dappPage.evaluate(() => {
      const appWindow = window as any
      appWindow.e2eAccountsChangedEvents = []
      appWindow.ethereum.on('accountsChanged', (accounts: string[]) => {
        appWindow.e2eAccountsChangedEvents.push(accounts)
      })
    })
  }

  /** Every account list the app got through `accountsChanged` since it was opened, oldest first. */
  async getAccountsChangedEvents(): Promise<string[][]> {
    return this.dappPage.evaluate(() => (window as any).e2eAccountsChangedEvents)
  }

  /**
   * Connects the app and moves it to the given network. Without `allowedAccountAddrs` the app
   * gets the wallet's selected account, as with a normal connection. With them, the app can see
   * exactly those accounts - see `allowOnlyAccounts` for how the selected account may change.
   */
  async connect(chainId: number, { allowedAccountAddrs }: { allowedAccountAddrs?: string[] } = {}) {
    const connectWindow = await this.requestConnection()

    await this.completeConnection(connectWindow, chainId, { allowedAccountAddrs })
  }

  /** Asks the wallet to connect the app, and returns the connect window without acting on it. */
  async requestConnection(): Promise<Page> {
    return this.sendRequest(CONNECT_REQUEST_ID, 'eth_requestAccounts', [])
  }

  /**
   * Finishes a connection that `requestConnection` started, and moves the app to the given network.
   * `holdToConnect` is for apps the wallet warns about, where Connect has to be held down.
   */
  async completeConnection(
    connectWindow: Page,
    chainId: number,
    {
      allowedAccountAddrs,
      holdToConnect = false
    }: { allowedAccountAddrs?: string[]; holdToConnect?: boolean } = {}
  ) {
    if (allowedAccountAddrs) await this.allowOnlyAccounts(connectWindow, allowedAccountAddrs)

    const connectButton = await this.getReadyConnectButton(connectWindow)
    if (holdToConnect) {
      await holdAndWaitForWindowClose(connectButton)
    } else {
      await clickAndWaitForWindowClose(connectButton)
    }

    const connectedAccountAddrs = expectRequestResolved(
      'connecting the app',
      await this.getRequestOutcome(CONNECT_REQUEST_ID)
    ) as string[]
    if (allowedAccountAddrs) {
      expect([...connectedAccountAddrs].sort(), 'the accounts the app got when connecting').toEqual(
        [...allowedAccountAddrs].sort()
      )
    }

    expectRequestResolved(
      `moving the app to chain ${chainId}`,
      await this.sendRequestWithoutPrompt(SWITCH_NETWORK_REQUEST_ID, 'wallet_switchEthereumChain', [
        { chainId: `0x${chainId.toString(16)}` }
      ])
    )
  }

  /**
   * Sends a request the wallet has to show to the user, and returns the request window it
   * opens. The request itself settles later, read it with `getRequestOutcome`.
   */
  async sendRequest(requestId: string, method: string, params: DappRequestParams): Promise<Page> {
    return this.sendRequestsAtOnce([{ id: requestId, method, params }])
  }

  /** Like `sendRequest`, for requests that reach the wallet in the same moment. */
  async sendRequestsAtOnce(requests: DappRequest[]): Promise<Page> {
    const requestWindowPromise = this.context.waitForEvent('page', {
      timeout: REQUEST_WINDOW_TIMEOUT
    })

    await this.startRequests(requests)

    const requestWindow = await requestWindowPromise
    await requestWindow.waitForLoadState('domcontentloaded')

    return requestWindow
  }

  /**
   * Sends requests in the same moment and does not wait for the wallet, such as when a request
   * window is already open. With `afterRequestId` they are sent as soon as that request is
   * approved, as apps do when they ask for a sign-in right after connecting. With `sendTime` they
   * are sent at that time, in milliseconds since the epoch.
   */
  async startRequests(
    requests: DappRequest[],
    { afterRequestId, sendTime }: { afterRequestId?: string; sendTime?: number } = {}
  ) {
    // Not awaited inside the page, as the requests only settle once the user acts on them
    await this.dappPage.evaluate(
      ({ list, previousId, time }) => {
        const appWindow = window as any
        appWindow.e2eRequestOutcomes = appWindow.e2eRequestOutcomes || {}
        appWindow.e2eRequests = appWindow.e2eRequests || {}

        const send = () =>
          list.forEach(({ id, method, params }) => {
            appWindow.e2eRequests[id] = appWindow.ethereum.request({ method, params })
            appWindow.e2eRequests[id].then(
              (result: unknown) => {
                appWindow.e2eRequestOutcomes[id] = { status: 'resolved', result }
              },
              (error: { code: number; message: string }) => {
                appWindow.e2eRequestOutcomes[id] = {
                  status: 'rejected',
                  code: error.code,
                  message: error.message
                }
              }
            )
          })

        if (time) {
          setTimeout(send, time - Date.now())
          return
        }

        if (!previousId) {
          send()
          return
        }

        // A refused connection is reported by its own outcome
        appWindow.e2eRequests[previousId].then(send, () => {})
      },
      { list: requests, previousId: afterRequestId, time: sendTime }
    )
  }

  /** Sends a request the wallet answers without asking the user, and returns what the app was told. */
  async sendRequestWithoutPrompt(
    requestId: string,
    method: string,
    params: DappRequestParams
  ): Promise<DappRequestOutcome> {
    await this.startRequests([{ id: requestId, method, params }])

    return this.getRequestOutcome(requestId)
  }

  /** Waits for the request to settle and returns what the app was told. */
  async getRequestOutcome(requestId: string): Promise<DappRequestOutcome> {
    const outcomeHandle = await this.dappPage.waitForFunction(
      (id) => (window as any).e2eRequestOutcomes?.[id],
      requestId,
      { timeout: REQUEST_OUTCOME_TIMEOUT }
    )

    try {
      return (await outcomeHandle.jsonValue()) as DappRequestOutcome
    } finally {
      await outcomeHandle.dispose()
    }
  }

  /** Whether the request is still waiting for the user, as the app sees it. */
  async isRequestPending(requestId: string): Promise<boolean> {
    return this.dappPage.evaluate((id) => !(window as any).e2eRequestOutcomes?.[id], requestId)
  }

  /** The connect button, once the security check of the app is done and it can be pressed. */
  async getReadyConnectButton(connectWindow: Page): Promise<Locator> {
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    // RN-Web drops aria-disabled once the button is enabled, see SignMessagePage.signMessage
    await expect(connectButton).not.toHaveAttribute('aria-disabled', 'true', {
      timeout: DAPP_SECURITY_CHECK_TIMEOUT
    })

    return connectButton
  }

  /**
   * Lets the app see exactly the given accounts, from the account select in the connect screen's
   * header. The app always sees the account it uses, so when the selected account isn't one of
   * them the first one is picked - which also makes it the wallet's selected account.
   */
  private async allowOnlyAccounts(connectWindow: Page, allowedAccountAddrs: string[]) {
    const selectedAccountAddr = await this.getSelectedAccount()
    const accountToUseAddr =
      selectedAccountAddr && allowedAccountAddrs.includes(selectedAccountAddr)
        ? selectedAccountAddr
        : allowedAccountAddrs[0]!

    await connectWindow.getByTestId(selectors.dappConnectAccountSelect).click()
    if (accountToUseAddr !== selectedAccountAddr) {
      await connectWindow.getByTestId(selectors.dappConnectAccountOption(accountToUseAddr)).click()
    }

    // Hides every other account, then shows back the rest of the allowed ones
    await connectWindow.getByTestId(selectors.dappConnectLimitToSelectedAccount).click()
    for (const accountAddr of allowedAccountAddrs) {
      if (accountAddr === accountToUseAddr) continue

      await connectWindow.getByTestId(selectors.dappConnectShowAccount(accountAddr)).click()
    }

    const doneButton = connectWindow.getByTestId(selectors.dappConnectAccountSelectDone)
    await doneButton.click()
    await expect(doneButton).toBeHidden()
  }
}
