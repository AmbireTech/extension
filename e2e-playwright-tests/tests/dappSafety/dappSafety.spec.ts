import { BA_ADDRESS, baParams, SA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'
import { getAddress, hexlify, toUtf8Bytes, verifyMessage, verifyTypedData } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { BrowserContext, errors, expect, Locator, Page } from '@playwright/test'

import { DappRequestOutcome } from '../../pages/stubDappPage'

const CHAIN_ID = mainConstants.chainIds.base
const CONNECT_REQUEST_ID = 'connect'
const STUB_DAPP_PATH = '/e2e-stub-dapp'

// None of these hosts is served by anyone: the stub app answers for them through a route
const SCAM_SITE_HOST = 'e2e-scam-site.com'
const LOOKALIKE_SITE_URL = `https://uniswap-rewards.com${STUB_DAPP_PATH}`
const SHARED_HOSTING_SITE_URL = `https://e2e-app.vercel.app${STUB_DAPP_PATH}`
const scamSiteUrl = `https://${SCAM_SITE_HOST}${STUB_DAPP_PATH}`

// Not an account of ours, and not a contract that anyone uses
const SCAM_RECIPIENT_ADDR = '0x1111111111111111111111111111111111111111'
// A public token on Base that the test accounts do not hold
const AERODROME_TOKEN_ADDR = '0x940181a94A35A4569E4529A3CDfB74e38FD98631'

const HARMFUL_APP_BANNER = 'Potentially harmful app'
const HARMFUL_TRANSACTION_BANNER = 'Potentially harmful transaction'
const SUSPICIOUS_HOSTING_BANNER = 'Suspicious app hosting'
const HOLD_TO_SIGN_TEXT = 'Hold to sign'
const HOLD_TO_CONTINUE_TEXT = 'Hold to continue anyway'
const REQUEST_SCREEN_TIMEOUT = 30000

const PERMIT_TYPES = {
  Permit: [
    { name: 'owner', type: 'address' },
    { name: 'spender', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' }
  ]
}
const PERMIT_DOMAIN = {
  name: 'E2E Token',
  version: '1',
  chainId: CHAIN_ID,
  verifyingContract: '0x2222222222222222222222222222222222222222'
}
const PERMIT_MESSAGE = {
  owner: BA_ADDRESS,
  spender: SCAM_RECIPIENT_ADDR,
  value: '1000000',
  nonce: '0',
  deadline: '4102444800'
}

const buildPermitRequest = () => [
  BA_ADDRESS,
  JSON.stringify({
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' }
      ],
      ...PERMIT_TYPES
    },
    domain: PERMIT_DOMAIN,
    primaryType: 'Permit',
    message: PERMIT_MESSAGE
  })
]

/** A sign-in message as EIP-4361 defines it, for the app on `host`. */
const buildSiweRequest = (host: string, nonce: string) => {
  const message = [
    `${host} wants you to sign in with your Ethereum account:`,
    getAddress(BA_ADDRESS),
    '',
    'Sign in to the Ambire e2e app.',
    '',
    `URI: https://${host}`,
    'Version: 1',
    `Chain ID: ${CHAIN_ID}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`
  ].join('\n')

  return { message, params: [hexlify(toUtf8Bytes(message)), BA_ADDRESS] }
}

const buildSendTransactionRequest = (to: string) => [{ from: BA_ADDRESS, to, value: '0x0' }]

const TEST_NETWORK_CHAIN_ID = 424242
const TEST_NETWORK_RPC_HOST = 'e2e-rpc.example.com'
const TEST_NETWORK_JSON_RPC_RESULTS: Record<string, string> = {
  eth_chainId: `0x${TEST_NETWORK_CHAIN_ID.toString(16)}`,
  net_version: String(TEST_NETWORK_CHAIN_ID),
  eth_blockNumber: '0x1',
  eth_getCode: '0x',
  eth_getBalance: '0x0'
}

const buildAddNetworkRequest = () => [
  {
    chainId: `0x${TEST_NETWORK_CHAIN_ID.toString(16)}`,
    chainName: 'E2E Test Network',
    nativeCurrency: { name: 'E2E', symbol: 'E2E', decimals: 18 },
    rpcUrls: [`https://${TEST_NETWORK_RPC_HOST}`],
    blockExplorerUrls: ['https://e2e-explorer.example.com']
  }
]

/**
 * Answers the RPC of the test network, which the wallet asks before it adds a network. Any call
 * the wallet makes that is not listed gets an empty result, as a node that does not know it would.
 */
const routeTestNetworkRpc = (context: BrowserContext) =>
  context.route(
    (url) => url.hostname === TEST_NETWORK_RPC_HOST,
    async (route) => {
      const body = JSON.parse(route.request().postData() || '[]')
      const answer = ({ id, method }: { id: number; method: string }) => ({
        jsonrpc: '2.0',
        id,
        result: TEST_NETWORK_JSON_RPC_RESULTS[method] ?? null
      })

      await route.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(Array.isArray(body) ? body.map(answer) : answer(body))
      })
    }
  )

// EIP-747 sends this one as an object, not a list
const buildWatchAssetRequest = () => ({
  type: 'ERC20',
  options: { address: AERODROME_TOKEN_ADDR, symbol: 'AERO', decimals: 18 }
})

/** The fields of an app record that the wallet needs to show the app as connected. */
type StoredDapp = {
  id: string
  name: string
  url: string
  description: string
  icon: string | null
  category: string | null
  tvl: number | null
  twitter: string | null
  geckoId: string | null
  chainIds: number[]
  chainId: number
  isConnected: boolean
  connectedSources: string[]
  isFeatured: boolean
  isCustom: boolean
  favorite: boolean
  blacklisted: string
}

/** The app as the wallet keeps it after the user connected it, with nothing else in the list. */
const buildConnectedDapp = (host: string): StoredDapp => ({
  id: host,
  name: host,
  url: `https://${host}`,
  description: '',
  icon: null,
  category: null,
  tvl: null,
  twitter: null,
  geckoId: null,
  chainIds: [CHAIN_ID],
  chainId: CHAIN_ID,
  isConnected: true,
  connectedSources: ['injected'],
  isFeatured: false,
  isCustom: true,
  favorite: false,
  blacklisted: 'VERIFIED'
})

const expectResolved = (requestName: string, outcome: DappRequestOutcome) => {
  expect(outcome.status, `${requestName}: ${JSON.stringify(outcome)}`).toBe('resolved')

  return outcome.status === 'resolved' ? (outcome.result as string) : ''
}

const expectUserRejected = (requestName: string, outcome: DappRequestOutcome) => {
  expect(outcome, requestName).toMatchObject({
    status: 'rejected',
    code: mainConstants.dappErrorCodes.userRejected
  })
}

// Longer than an approval takes to reach the app and close the window after a click
const CLICK_APPROVAL_WINDOW_MS = 1000

/** Fails when a plain click on a hold button approves the request. */
const expectClickDoesNotApprove = async (
  button: Locator,
  requestWindow: Page,
  isRequestPending: () => Promise<boolean>
) => {
  await button.click()
  // A click that does nothing leaves no state to wait for, so the approval it might cause gets a
  // fixed window to close the request window in
  const isClosedByClick = await requestWindow
    .waitForEvent('close', { timeout: CLICK_APPROVAL_WINDOW_MS })
    .then(
      () => true,
      (error) => {
        if (error instanceof errors.TimeoutError) return false
        throw error
      }
    )

  expect(isClosedByClick, 'a click on the hold button approved the request').toBe(false)
  expect(await isRequestPending(), 'the request after a click on the hold button').toBe(true)
}

const expectVisible = (page: Page, text: string) =>
  expect(page.getByText(text, { exact: true }), `the wallet shows "${text}"`).toBeVisible({
    timeout: REQUEST_SCREEN_TIMEOUT
  })

test.describe('dappSafety', { tag: '@dappSafety' }, () => {
  test.afterEach(async ({ context }) => {
    await context.close()
  })

  // Bug: an app on the scam list gets approved with a click, or by a request the user never saw
  test('a user on a scam-listed site has to hold down every approval', async ({ pages }) => {
    await pages.initWithStorage(baParams, { scamList: { list: { domains: [SCAM_SITE_HOST] } } })
    const { stubDapp, signMessage, dappRequest } = pages
    await routeTestNetworkRpc(stubDapp.context)
    await stubDapp.open(scamSiteUrl)

    await test.step('connecting needs a hold, and a click does not connect', async () => {
      const connectWindow = await stubDapp.requestConnection()
      const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

      await expectVisible(connectWindow, 'Danger')
      await expectVisible(connectWindow, 'Potential danger!')
      await expect(connectButton).toHaveText(HOLD_TO_CONTINUE_TEXT)
      await expectClickDoesNotApprove(connectButton, connectWindow, () =>
        stubDapp.isRequestPending(CONNECT_REQUEST_ID)
      )

      await stubDapp.completeConnection(connectWindow, CHAIN_ID, { holdToConnect: true })
    })

    await test.step('a permit-like signature needs a hold', async () => {
      const requestId = 'typed-data'
      const signWindow = await stubDapp.sendRequest(
        requestId,
        'eth_signTypedData_v4',
        buildPermitRequest()
      )
      const signButton = signMessage.signButton(signWindow)

      await expectVisible(signWindow, HARMFUL_APP_BANNER)
      await expect(signButton).toHaveText(HOLD_TO_SIGN_TEXT)
      await expectClickDoesNotApprove(signButton, signWindow, () =>
        stubDapp.isRequestPending(requestId)
      )

      await signMessage.holdToSign(signWindow)

      const signature = expectResolved(
        'signing the permit',
        await stubDapp.getRequestOutcome(requestId)
      )
      expect(verifyTypedData(PERMIT_DOMAIN, PERMIT_TYPES, PERMIT_MESSAGE, signature)).toBe(
        getAddress(BA_ADDRESS)
      )
    })

    await test.step('a sign-in needs a hold, and auto-login is off, so the next one asks again', async () => {
      const firstRequestId = 'sign-in-1'
      const firstSignIn = buildSiweRequest(SCAM_SITE_HOST, 'e2eSignIn1')
      const signWindow = await stubDapp.sendRequest(
        firstRequestId,
        'personal_sign',
        firstSignIn.params
      )
      const signButton = signMessage.signButton(signWindow)

      await expectVisible(signWindow, HARMFUL_APP_BANNER)
      await expect(signButton).toHaveText('Hold to sign in')
      await expect(
        signWindow.getByTestId(selectors.siweAutoLoginToggle).locator('input')
      ).toBeDisabled()
      await expectClickDoesNotApprove(signButton, signWindow, () =>
        stubDapp.isRequestPending(firstRequestId)
      )

      await signMessage.holdToSign(signWindow)

      const signature = expectResolved(
        'signing in',
        await stubDapp.getRequestOutcome(firstRequestId)
      )
      expect(verifyMessage(firstSignIn.message, signature)).toBe(getAddress(BA_ADDRESS))

      // sendRequest fails when no window opens, which is what a silent sign-in would cause
      const secondRequestId = 'sign-in-2'
      const secondSignWindow = await stubDapp.sendRequest(
        secondRequestId,
        'personal_sign',
        buildSiweRequest(SCAM_SITE_HOST, 'e2eSignIn2').params
      )
      await expect(signMessage.signButton(secondSignWindow)).toHaveText('Hold to sign in')
      await signMessage.holdToSign(secondSignWindow)
      expectResolved('signing in again', await stubDapp.getRequestOutcome(secondRequestId))
    })

    await test.step('a transaction needs a hold', async () => {
      const requestId = 'transaction'
      const requestWindow = await stubDapp.sendRequest(
        requestId,
        'eth_sendTransaction',
        buildSendTransactionRequest(SA_ADDRESS)
      )

      await expectVisible(requestWindow, HARMFUL_APP_BANNER)
      await expect(dappRequest.transactionHoldButton(requestWindow)).toHaveText(HOLD_TO_SIGN_TEXT, {
        timeout: REQUEST_SCREEN_TIMEOUT
      })
      await expect(dappRequest.transactionClickButton(requestWindow)).toHaveCount(0)

      await dappRequest.rejectRequest(requestWindow, selectors.transactionButtonReject)
      expectUserRejected('rejecting the transaction', await stubDapp.getRequestOutcome(requestId))
    })

    await test.step('adding a network needs a hold', async () => {
      const requestId = 'add-network'
      const requestWindow = await stubDapp.sendRequest(
        requestId,
        'wallet_addEthereumChain',
        buildAddNetworkRequest()
      )

      await expectVisible(requestWindow, HARMFUL_APP_BANNER)
      // The wallet checks the network first, and asks for the hold only for the step after that
      const addNetworkButton = dappRequest.addNetworkButton(requestWindow)
      await expect(addNetworkButton).toHaveText('Check RPC')
      await addNetworkButton.click()
      await expect(addNetworkButton).toHaveText('Hold to add network')

      await dappRequest.rejectRequest(requestWindow, selectors.addNetworkRejectButton)
      expectUserRejected('rejecting the network', await stubDapp.getRequestOutcome(requestId))
    })

    await test.step('adding a token needs a hold', async () => {
      const requestId = 'add-token'
      const requestWindow = await stubDapp.sendRequest(
        requestId,
        'wallet_watchAsset',
        buildWatchAssetRequest()
      )

      await expectVisible(requestWindow, HARMFUL_APP_BANNER)
      await expect(dappRequest.addTokenButton(requestWindow)).toHaveText('Hold to add token')

      await dappRequest.rejectRequest(requestWindow, selectors.addTokenRejectButton)
      expectUserRejected('rejecting the token', await stubDapp.getRequestOutcome(requestId))
    })
  })

  // Bug: a site that copies a well-known app is connected like any other new site
  test('a lookalike of a known app needs a hold to connect', async ({ pages }) => {
    await pages.initWithStorage(baParams)
    await pages.stubDapp.open(LOOKALIKE_SITE_URL)

    const connectWindow = await pages.stubDapp.requestConnection()
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    await expectVisible(connectWindow, 'Warning!')
    await expect(
      connectWindow.getByText(/looks like the official Uniswap website \(uniswap\.org\)/)
    ).toBeVisible()
    await expect(connectButton).toHaveText(HOLD_TO_CONTINUE_TEXT)
    // The passed badge on a lookalike would tell the user that the site is safe
    await expect(connectWindow.getByTestId(selectors.dappSecurityCheckPassed)).toHaveCount(0)

    await pages.stubDapp.completeConnection(connectWindow, CHAIN_ID, { holdToConnect: true })
  })

  // Bug: while the list is loading the site can be connected, or after a failed download the
  // user is never told that the site was not checked
  test('a site is not connected while the check loads, and a failed check asks for a hold', async ({
    pages
  }) => {
    let failListDownload: () => void
    const listDownloadHeld = new Promise<void>((resolve) => {
      failListDownload = resolve
    })

    await pages.initWithStorage(baParams, {
      scamList: {
        handler: async (route) => {
          await listDownloadHeld
          await route.fulfill({ status: 500 })
        }
      }
    })
    await pages.stubDapp.open()

    const connectWindow = await pages.stubDapp.requestConnection()
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    await test.step('the button is disabled while the list downloads', async () => {
      await expect(connectButton).toHaveText('Loading...')
      await expect(connectButton).toHaveAttribute('aria-disabled', 'true')
    })

    await test.step('after the download fails the user is told the site was not checked', async () => {
      failListDownload()

      await expectVisible(
        connectWindow,
        "We couldn't check this domain for malicious activity. Proceed with caution."
      )
      await expect(connectButton).toHaveText('Hold to connect')
    })

    await pages.stubDapp.completeConnection(connectWindow, CHAIN_ID, { holdToConnect: true })
  })

  // Bug: a transaction to an address on the scam list is signed with a click
  test('a transaction to a scam-listed address needs a hold, even from a normal site', async ({
    pages
  }) => {
    await pages.initWithStorage(baParams, {
      scamList: { list: { addresses: [SCAM_RECIPIENT_ADDR] } }
    })
    const { stubDapp, dappRequest } = pages
    await stubDapp.open()
    // The connect button waits for the list, so the list is here when the request comes
    await stubDapp.connect(CHAIN_ID)

    const requestId = 'transaction'
    const requestWindow = await stubDapp.sendRequest(
      requestId,
      'eth_sendTransaction',
      buildSendTransactionRequest(SCAM_RECIPIENT_ADDR)
    )

    await expectVisible(requestWindow, HARMFUL_TRANSACTION_BANNER)
    await expect(dappRequest.transactionHoldButton(requestWindow)).toHaveText(HOLD_TO_SIGN_TEXT)
    await expect(dappRequest.transactionClickButton(requestWindow)).toHaveCount(0)

    await dappRequest.rejectRequest(requestWindow, selectors.transactionButtonReject)
    expectUserRejected('rejecting the transaction', await stubDapp.getRequestOutcome(requestId))
  })

  // Bug: an app the user connected keeps its approvals after it lands on the scam list
  test('a site that got on the scam list after the user connected it needs a hold to sign', async ({
    pages
  }) => {
    await pages.initWithStorage(
      { ...baParams, dappsV2: [buildConnectedDapp(SCAM_SITE_HOST)] },
      { scamList: { list: { domains: [SCAM_SITE_HOST] } } }
    )
    const { stubDapp, signMessage, dappRequest } = pages
    await stubDapp.open(scamSiteUrl)

    const requestId = 'typed-data'
    const signWindow = await stubDapp.sendRequest(
      requestId,
      'eth_signTypedData_v4',
      buildPermitRequest()
    )

    await expectVisible(signWindow, HARMFUL_APP_BANNER)
    await expect(signMessage.signButton(signWindow)).toHaveText(HOLD_TO_SIGN_TEXT)

    await dappRequest.rejectRequest(signWindow, selectors.signMessageRejectButton)
    expectUserRejected('rejecting the permit', await stubDapp.getRequestOutcome(requestId))
  })

  // Bug: a site on shared hosting stays flagged after the user trusted it, or goes unflagged
  // without the user's say
  test('a site on shared hosting is flagged until the user trusts it', async ({ pages }) => {
    await pages.initWithStorage(baParams)
    const { stubDapp, signMessage, dappRequest } = pages
    await stubDapp.open(SHARED_HOSTING_SITE_URL)

    const connectWindow = await stubDapp.requestConnection()
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    await test.step('the connect screen warns and offers to trust the app', async () => {
      await expectVisible(connectWindow, 'Warning!')
      await expect(connectButton).toHaveText(HOLD_TO_CONTINUE_TEXT)
      await connectWindow.getByTestId(selectors.dappConnectTrustButton).click()
    })

    await test.step('after trusting, the screen says so and a click connects', async () => {
      await expectVisible(connectWindow, 'Trusted by you')
      await expect(connectButton).toHaveText('Connect')

      await stubDapp.completeConnection(connectWindow, CHAIN_ID)
    })

    await test.step('a signature request no longer carries the hosting warning', async () => {
      const requestId = 'typed-data'
      const signWindow = await stubDapp.sendRequest(
        requestId,
        'eth_signTypedData_v4',
        buildPermitRequest()
      )

      // A hold button would mean the app is still flagged
      await expect(signMessage.signButton(signWindow)).toHaveText('Sign', {
        timeout: REQUEST_SCREEN_TIMEOUT
      })
      await expect(signWindow.getByText(SUSPICIOUS_HOSTING_BANNER, { exact: true })).toHaveCount(0)
      await expect(signWindow.getByText(HARMFUL_APP_BANNER, { exact: true })).toHaveCount(0)

      await dappRequest.rejectRequest(signWindow, selectors.signMessageRejectButton)
      expectUserRejected('rejecting the permit', await stubDapp.getRequestOutcome(requestId))
    })
  })
})
