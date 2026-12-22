import { baParams, SA_ADDRESS, SEED, saParams } from 'constants/env'
import { AMBIRE_RPC_URLS } from 'constants/networks'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { OutgoingRequest } from 'pages/privacyPage'
import { PageManager } from 'pages/utils/page_instances'

import { expect } from '@playwright/test'

import { test } from '../../../fixtures/pageObjects'
import { runSimpleTransferFlow } from '../../../flows/transferFlow'

const ETHEREUM_CHAIN_ID = 1
// Paid, with the fee, from the ETH that the Basic Account holds on Ethereum. The broadcast is
// mocked, so the ETH stays there for the next run
const MAX_PRIVACY_SEND_AMOUNT = '0.00001'
const RELAYER_HOST = 'relayer.ambire.com'

// How long the requests of a loading dashboard are watched, to see that none goes to a service.
// No element or response marks the last request, and the wallet keeps updating the portfolio in
// the background, so the window is fixed.
const DASHBOARD_REQUESTS_WINDOW_MS = 10000

/**
 * The options of the Custom privacy tab that the wallet calls a service for by itself, while the
 * dashboard loads, by the feature flag each sets. The others need a journey of their own, like
 * signing with a Ledger or importing a Safe account.
 */
const OPT_OUT_SERVICES: {
  flag: string
  isRequestToService: (request: OutgoingRequest) => boolean
}[] = [
  {
    flag: 'networkConfig',
    isRequestToService: ({ url }) =>
      url.hostname === RELAYER_HOST && url.pathname === '/v2/config/networks'
  },
  {
    flag: 'tokenAndDefiAutoDiscovery',
    isRequestToService: ({ url }) =>
      url.hostname === RELAYER_HOST && url.pathname.startsWith('/velcro-v3/portfolio')
  },
  {
    flag: 'tokenPrices',
    isRequestToService: ({ url }) =>
      url.hostname === 'cena.ambire.com' && url.pathname.startsWith('/api/v3')
  },
  {
    flag: 'gasTank',
    isRequestToService: ({ url }) =>
      url.hostname === RELAYER_HOST && url.pathname.endsWith('/portfolio-additional')
  },
  {
    // Not a service of its own: the headers with the app's version and install it adds to the
    // requests to Ambire
    flag: 'ambireAnalytics',
    isRequestToService: ({ headers }) =>
      Object.keys(headers).some((header) => header.startsWith('x-app-'))
  }
]

const SWAP_PROVIDER_HOSTS = ['li.quest', 'dedicated-backend.socket.tech']

const isRequestToSwapProvider = ({ url }: OutgoingRequest) =>
  SWAP_PROVIDER_HOSTS.includes(url.hostname)

/** The URLs of `requests` to each service of `OPT_OUT_SERVICES` and to the swap providers */
const getServicesReached = (requests: OutgoingRequest[]) => ({
  ...Object.fromEntries(
    OPT_OUT_SERVICES.map(({ flag, isRequestToService }) => [
      flag,
      requests.filter(isRequestToService).map(({ url }) => url.href)
    ])
  ),
  swapProviders: requests.filter(isRequestToSwapProvider).map(({ url }) => url.href)
})

/** Checks that the wallet loaded something from the RPC of Ethereum and sent nothing anywhere else */
const expectRequestsOnlyToEthereumRpc = (requests: OutgoingRequest[]) => {
  const requestUrls = requests.map(({ url }) => url.href)
  expect(
    requestUrls.filter((url) => url === AMBIRE_RPC_URLS.ethereum).length,
    'The wallet loaded the account from the RPC of Ethereum, so the requests were recorded'
  ).toBeGreaterThan(0)
  expect(
    requestUrls.filter((url) => url !== AMBIRE_RPC_URLS.ethereum),
    'Requests that left the wallet under max privacy, to anything but the RPC of Ethereum'
  ).toEqual([])
}

/** Checks on Custom > Network connection that every network but Ethereum is turned off */
const expectOnlyEthereumOn = async (pages: PageManager) => {
  await pages.privacy.openNetworkConnection()
  const networkRows = pages.privacy.page.locator(selectors.privacy.networkConnectionRows)
  await expect(networkRows.first()).toBeVisible()
  await expect(
    networkRows.filter({ hasNotText: 'Disabled' }),
    'Every network but Ethereum is turned off'
  ).toHaveCount(1)
  await expect(
    pages.privacy.page.getByTestId(selectors.privacy.networkConnectionRow(ETHEREUM_CHAIN_ID))
  ).not.toContainText('Disabled')
}

test.describe('general settings', { tag: '@generalSettings' }, () => {
  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('max privacy from Get started sends requests only to the Ethereum RPC, from the import to the loaded wallet', async ({
    pages
  }) => {
    await pages.initWithoutStorage()

    await test.step('turn on max privacy on Get started', async () => {
      await pages.privacy.turnOnMaxPrivacyOnGetStarted()
    })

    const outgoingRequests = await pages.privacy.recordOutgoingRequests()

    await test.step('import a recovery phrase', async () => {
      await pages.auth.importExistingAccountByRecoveryPhrase(SEED)
      // "Open wallet" opens the wallet in a window of its own, so the dashboard opens in this tab
      await pages.auth.goToDashboard()
      await pages.dashboard.waitForPortfolioLoaded()
    })

    await test.step('max privacy is on, with only Ethereum on', async () => {
      await pages.privacy.openPrivacySettings()
      await pages.privacy.expectMaxPrivacyIsOn()
      await expectOnlyEthereumOn(pages)
      await pages.dashboard.navigateToDashboard()
    })

    await test.step('restart the wallet', async () => {
      await pages.restartExtension()
      await pages.dashboard.waitForPortfolioLoaded()
      await pages.privacy.page.waitForTimeout(DASHBOARD_REQUESTS_WINDOW_MS)
      await outgoingRequests.stop()
    })

    await test.step('only the RPC of Ethereum got requests', async () => {
      expectRequestsOnlyToEthereumRpc(outgoingRequests.requests)
    })

    await test.step('max privacy is still on after the restart', async () => {
      await pages.privacy.openPrivacySettings()
      await pages.privacy.expectMaxPrivacyIsOn()
    })
  })

  // A recovery phrase imported on Get started holds no ETH on Ethereum to pay for a transaction,
  // so this one starts with the Basic Account, which does
  test('a transaction under max privacy sends requests only to the Ethereum RPC', async ({
    pages
  }) => {
    await pages.initWithStorage(baParams)

    await test.step('turn on max privacy', async () => {
      await pages.dashboard.waitForPortfolioLoaded()
      await pages.privacy.openPrivacySettings()
      await pages.privacy.turnOnMaxPrivacy()
      await expectOnlyEthereumOn(pages)
    })

    await test.step('restart the wallet', async () => {
      // So no request that started before max privacy was on is still on its way. The mock
      // starts only once it sees a request of the background, which the loaded wallet doesn't
      // send until the restart loads the account again
      await Promise.all([
        pages.basePage.mockBroadcast('The test checks where the requests of a transaction go'),
        pages.restartExtension()
      ])
      await pages.dashboard.waitForPortfolioLoaded()
    })

    // After the mock, as the mock answers some requests itself and only a route added after it
    // sees them. The test above checks the requests of a restart
    const outgoingRequests = await pages.privacy.recordOutgoingRequests()

    await runSimpleTransferFlow({
      pages,
      sendToken: tokens.eth.ethereum!,
      sendAmount: MAX_PRIVACY_SEND_AMOUNT,
      recipientAddress: SA_ADDRESS,
      payWithGasTank: false,
      message: 'Transfer done!'
    })

    await test.step('only the RPC of Ethereum got requests', async () => {
      await outgoingRequests.stop()
      expectRequestsOnlyToEthereumRpc(outgoingRequests.requests)
    })
  })

  test('a turned off option of the Custom privacy tab stops the requests to its service', async ({
    pages
  }) => {
    await pages.initWithStorage(saParams)

    await test.step('with every option on, the wallet calls each service', async () => {
      const requestsWithOptionsOn = await pages.privacy.recordOutgoingRequests()
      await pages.restartExtension()
      await pages.dashboard.waitForPortfolioLoaded()

      // Every service gets a request, or the check after turning them off below proves nothing
      await expect
        .poll(
          () =>
            Object.entries(getServicesReached(requestsWithOptionsOn.requests))
              .filter(([, requestUrls]) => !requestUrls.length)
              .map(([service]) => service),
          { message: 'Services that got no request with every option on' }
        )
        .toEqual([])
      await requestsWithOptionsOn.stop()
    })

    await test.step('turn off the options on the Custom tab', async () => {
      await pages.privacy.openPrivacySettings()
      await pages.privacy.click(selectors.privacy.modeTab('custom'))
      // Ambire analytics can't be turned off before the Email Vault, which needs it
      await pages.privacy.turnOffOptOut('emailVault')
      for (const { flag } of OPT_OUT_SERVICES) {
        await pages.privacy.turnOffOptOut(flag)
      }
      await pages.privacy.turnOffSwapProviders()
    })

    const requestsWithOptionsOff = await pages.privacy.recordOutgoingRequests()

    await test.step('restart the wallet', async () => {
      await pages.restartExtension()
      await pages.dashboard.waitForPortfolioLoaded()
      await pages.privacy.page.waitForTimeout(DASHBOARD_REQUESTS_WINDOW_MS)
      await requestsWithOptionsOff.stop()
    })

    await test.step('no turned off service got a request', async () => {
      expect(
        Object.fromEntries(
          Object.entries(getServicesReached(requestsWithOptionsOff.requests)).filter(
            ([, requestUrls]) => requestUrls.length
          )
        ),
        'Requests to the services of the options that are off, by option'
      ).toEqual({})
    })

    await test.step('the options are still off after the restart', async () => {
      await pages.privacy.openPrivacySettings()
      await pages.privacy.click(selectors.privacy.modeTab('custom'))
      for (const { flag } of OPT_OUT_SERVICES) {
        await expect(
          pages.privacy.getOptOutCheckbox(flag),
          `${flag} is still off`
        ).not.toBeChecked()
      }
      await expect(
        pages.privacy.page.locator(selectors.privacy.swapProviderToggles).first()
      ).toBeVisible()
      await expect(
        pages.privacy.getSwapProvidersOn(),
        'Every swap provider is still off'
      ).toHaveCount(0)
    })
  })
})

// A public contract that borrows on Aave v3 and on Morpho on Ethereum: the ether.fi Liquid ETH
// vault. Its loans change all the time, so the test reads them from the screen
const LOAN_VAULT_ADDRESS = '0xf0bb20865277aBd641a307eCe5Ee04E79073416C'
const AAVE_V3_POSITION = selectors.dashboard.defiPosition('1', 'AAVE v3')
const MORPHO_POSITION = selectors.dashboard.defiPosition('1', 'Morpho')
// The vault holds hundreds of millions, so its balance moves with the prices while the test runs
const LOAN_VAULT_BALANCE_TOLERANCE_RATIO = 0.002
const RENAMED_ACCOUNT_NAME = 'Loan vault'

let sharedPages: PageManager

/** How much two balances of the vault differ, as a share of the larger one */
const getBalanceDifference = (balanceUsd: number, otherBalanceUsd: number) =>
  Math.abs(balanceUsd - otherBalanceUsd) / Math.max(balanceUsd, otherBalanceUsd)

// The accounts of one wallet, so the tests share it: both use the vault that `beforeAll` adds as a
// view-only account
test.describe('account settings', { tag: '@generalSettings' }, () => {
  test.describe.configure({ mode: 'default' })

  test.beforeAll(async ({ pages }) => {
    await pages.initWithStorage(saParams)
    sharedPages = pages
    await sharedPages.settings.openAccountsPage()
    await sharedPages.settings.addViewOnlyAccountByAddress(LOAN_VAULT_ADDRESS)
  })

  test.afterAll(async () => {
    await sharedPages.context.close()
  })

  test.beforeEach(async () => {
    await sharedPages.dashboard.navigateToDashboard()
  })

  test('subtract loans from balance lowers the total by the Aave v3 and the Morpho loan', async () => {
    let totalBalanceUsd = 0
    let defiBalancesUsd: Record<string, number> = {}
    let totalWithoutLoansUsd = 0

    await test.step('with loans counted, read the total and the balance in each DeFi app', async () => {
      await sharedPages.settings.setSubtractLoansFromBalance(false)
      await sharedPages.dashboard.navigateToDashboard()
      await sharedPages.dashboard.selectAccount(LOAN_VAULT_ADDRESS)
      totalBalanceUsd = await sharedPages.dashboard.getTotalBalanceUsd()
      defiBalancesUsd = await sharedPages.dashboard.getDefiPositionBalancesUsd([
        AAVE_V3_POSITION,
        MORPHO_POSITION
      ])
    })

    await test.step('subtract the loans', async () => {
      await sharedPages.settings.setSubtractLoansFromBalance(true)
      await sharedPages.dashboard.navigateToDashboard()
    })

    await test.step('the total is lower by the loans in each DeFi app', async () => {
      totalWithoutLoansUsd = await sharedPages.dashboard.getTotalBalanceUsd()
      // Waits for every DeFi app of the first read, so that one still loading isn't taken for a loan
      const defiBalancesWithoutLoansUsd = await sharedPages.dashboard.getDefiPositionBalancesUsd(
        Object.keys(defiBalancesUsd)
      )
      const loansUsd = Object.fromEntries(
        Object.entries(defiBalancesUsd).map(([position, balanceUsd]) => [
          position,
          balanceUsd - (defiBalancesWithoutLoansUsd[position] ?? 0)
        ])
      )

      expect(
        loansUsd[AAVE_V3_POSITION],
        'The Aave v3 loan is subtracted from Aave v3'
      ).toBeGreaterThan(0)
      expect(
        loansUsd[MORPHO_POSITION],
        'The Morpho loan is subtracted from Morpho'
      ).toBeGreaterThan(0)

      const allLoansUsd = Object.values(loansUsd).reduce((sum, loanUsd) => sum + loanUsd, 0)
      expect(
        getBalanceDifference(totalBalanceUsd - totalWithoutLoansUsd, allLoansUsd),
        `The total went from $${totalBalanceUsd} to $${totalWithoutLoansUsd}, lower by the loans of $${allLoansUsd} in the DeFi apps (${JSON.stringify(loansUsd)})`
      ).toBeLessThan(LOAN_VAULT_BALANCE_TOLERANCE_RATIO)
    })

    await test.step('the loans are still subtracted after a restart', async () => {
      await sharedPages.restartExtension()
      const totalAfterRestartUsd = await sharedPages.dashboard.getTotalBalanceUsd()
      expect(
        getBalanceDifference(totalAfterRestartUsd, totalWithoutLoansUsd),
        `The total is $${totalAfterRestartUsd} after the restart, and was $${totalWithoutLoansUsd} without the loans`
      ).toBeLessThan(LOAN_VAULT_BALANCE_TOLERANCE_RATIO)
      await sharedPages.settings.openSettingsGeneral()
      await sharedPages.settings.expectSubtractLoansFromBalance(true)
    })
  })

  test('a renamed account moved to another place keeps its name', async () => {
    let expectedAccountOrder: string[] = []

    await test.step('rename the last account and move it to the top', async () => {
      await sharedPages.settings.openAccountsPage()
      const accountOrder = await sharedPages.settings.getListedAccountAddresses()
      expect(accountOrder.at(-1), 'The vault, added last, is the last account').toBe(
        LOAN_VAULT_ADDRESS
      )

      await sharedPages.settings.renameAccount(LOAN_VAULT_ADDRESS, RENAMED_ACCOUNT_NAME)
      await sharedPages.settings.dragAccountOnto(LOAN_VAULT_ADDRESS, accountOrder[0]!)
      expectedAccountOrder = [LOAN_VAULT_ADDRESS, ...accountOrder.slice(0, -1)]
    })

    const expectAccountsInOrderWithName = async (where: string) => {
      await expect
        .poll(() => sharedPages.settings.getListedAccountAddresses(), {
          message: `The accounts in ${where}, from top to bottom`
        })
        .toEqual(expectedAccountOrder)
      await expect(
        sharedPages.settings.page.getByTestId(selectors.accountRow(LOAN_VAULT_ADDRESS)),
        `The moved account keeps its name in ${where}`
      ).toContainText(RENAMED_ACCOUNT_NAME)
    }

    await test.step('settings and the account selector show the new order and name', async () => {
      await expectAccountsInOrderWithName('Settings > Accounts')
      await sharedPages.dashboard.navigateToDashboard()
      await sharedPages.dashboard.click(selectors.accountSelectBtn)
      await expectAccountsInOrderWithName('the account selector')
    })

    await test.step('the order and the name are the same after a restart', async () => {
      await sharedPages.restartExtension()
      await sharedPages.settings.openAccountsPage()
      await expectAccountsInOrderWithName('Settings > Accounts')
      await sharedPages.dashboard.navigateToDashboard()
      await sharedPages.dashboard.click(selectors.accountSelectBtn)
      await expectAccountsInOrderWithName('the account selector')
    })
  })
})
