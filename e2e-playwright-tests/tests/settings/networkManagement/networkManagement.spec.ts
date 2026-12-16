import { saParams } from 'constants/env'
import selectors from 'constants/selectors'

import { expect } from '@playwright/test'

import { test } from '../../../fixtures/pageObjects'
import { runAddManualNetworkFlow, runChainlistFlow } from '../../../flows/networkManagementFlow'
import { PageManager } from '../../../pages/utils/page_instances'

const BASE_CHAIN_ID = 8453
const OPTIMISM_CHAIN_ID = '10'
const AMBIRE_BASE_RPC_URL = 'https://invictus.ambire.com/base'
const AMBIRE_ETHEREUM_RPC_URL = 'https://invictus.ambire.com/ethereum'
// The user's own RPCs, on a domain kept for examples. The test answers them itself
const OWN_BASE_RPC_URL = 'https://own-rpc.example.com/base'
const OWN_ETHEREUM_RPC_URL = 'https://own-rpc.example.com/ethereum'
// The prices of the other tokens may move while the test runs
const TOTAL_BALANCE_TOLERANCE_USD = 1

test.describe('network management', { tag: '@networkManagement' }, () => {
  test.setTimeout(80000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(saParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('adding network manually', async ({ pages }) => {
    await runAddManualNetworkFlow({ pages })
  })

  test('add, edit and disable network from Chainlist', async ({ pages }) => {
    await runChainlistFlow({ pages })
  })
})

let sharedPages: PageManager

// The RPC and the networks of one wallet, so the tests share it: none of them leaves the wallet in
// a state that the next one can't start from
test.describe('network connection', { tag: '@networkManagement' }, () => {
  test.describe.configure({ mode: 'default' })

  test.beforeAll(async ({ pages }) => {
    await pages.initWithStorage(saParams)
    sharedPages = pages
  })

  test.afterAll(async () => {
    await sharedPages.context.close()
  })

  test.beforeEach(async () => {
    await sharedPages.dashboard.navigateToDashboard()
  })

  test('an RPC of the network gets its requests, and an RPC of another network is refused', async () => {
    const ownRpcRequests: string[] = []
    // The own RPCs pass each call on to the Ambire RPC of their network, like a real one would
    await sharedPages.context.route(OWN_BASE_RPC_URL, async (route) => {
      // Not the CORS preflights, which carry no call
      if (route.request().method() === 'POST') ownRpcRequests.push(route.request().postData() ?? '')
      await route.fulfill({ response: await route.fetch({ url: AMBIRE_BASE_RPC_URL }) })
    })
    await sharedPages.context.route(OWN_ETHEREUM_RPC_URL, async (route) => {
      await route.fulfill({ response: await route.fetch({ url: AMBIRE_ETHEREUM_RPC_URL }) })
    })

    await test.step('open the RPC of Base', async () => {
      await sharedPages.privacy.openPrivacySettings()
      await sharedPages.privacy.openNetworkConnection()
      await sharedPages.privacy.openNetworkRpcSheet(BASE_CHAIN_ID)
    })

    await test.step('an RPC of Ethereum is refused for Base', async () => {
      await sharedPages.privacy.addRpcUrl(OWN_ETHEREUM_RPC_URL)
      await expect(
        sharedPages.privacy.page
          .getByText('This address is for another network, not Base', { exact: true })
          .filter({ visible: true })
      ).toBeVisible()
      await expect(
        sharedPages.privacy.getListedRpcUrl(OWN_ETHEREUM_RPC_URL),
        'The RPC of another network is not added'
      ).toHaveCount(0)
    })

    await test.step('save an RPC of Base', async () => {
      await sharedPages.privacy.addRpcUrl(OWN_BASE_RPC_URL)
      await expect(sharedPages.privacy.getListedRpcUrl(OWN_BASE_RPC_URL)).toBeVisible()
      await sharedPages.privacy.click(selectors.privacy.rpcSaveButton)
      await sharedPages.privacy.waitForSheetsClosed()
      await expect(
        sharedPages.privacy.page.getByTestId(selectors.privacy.networkConnectionRow(BASE_CHAIN_ID))
      ).toContainText('Your RPC')
    })

    await test.step('after a restart, the RPC of Base gets the requests and the Ambire RPC none', async () => {
      const outgoingRequests = await sharedPages.privacy.recordOutgoingRequests()
      ownRpcRequests.length = 0

      await sharedPages.restartExtension()
      await sharedPages.dashboard.waitForPortfolioLoaded()

      expect(ownRpcRequests.length, 'The wallet loads Base through the saved RPC').toBeGreaterThan(
        0
      )
      expect(
        outgoingRequests.map(({ url }) => url.href).filter((url) => url === AMBIRE_BASE_RPC_URL),
        'Requests to the Ambire RPC of Base, which the saved RPC replaced'
      ).toEqual([])
    })
  })

  test('a disabled network hides its tokens and their value until it is enabled', async () => {
    let totalBalanceUsd = 0
    let optimismTokenUsdValues: Record<string, number> = {}

    await test.step('the account holds tokens on OP Mainnet', async () => {
      optimismTokenUsdValues =
        await sharedPages.dashboard.getNetworkTokenUsdValues(OPTIMISM_CHAIN_ID)
      totalBalanceUsd = await sharedPages.dashboard.getTotalBalanceUsd()
      expect(
        Object.keys(optimismTokenUsdValues).length,
        'The test account must hold tokens on OP Mainnet'
      ).toBeGreaterThan(0)
    })

    await test.step('disable OP Mainnet', async () => {
      await sharedPages.settings.openNetworkDetails('OP Mainnet')
      await sharedPages.settings.setNetworkEnabled(false)
      await sharedPages.dashboard.navigateToDashboard()
    })

    await test.step('its tokens and their value are gone from the dashboard', async () => {
      const optimismValueUsd = Object.values(optimismTokenUsdValues).reduce((a, b) => a + b, 0)
      // Polled, as the list can still show the networks from before for a moment
      await expect
        .poll(() => sharedPages.dashboard.getNetworkTokenUsdValues(OPTIMISM_CHAIN_ID), {
          message: 'Tokens of the disabled OP Mainnet on the dashboard'
        })
        .toEqual({})
      const totalWithoutOptimismUsd = await sharedPages.dashboard.getTotalBalanceUsd()
      expect(
        Math.abs(totalWithoutOptimismUsd - (totalBalanceUsd - optimismValueUsd)),
        `The total no longer counts the $${optimismValueUsd} on OP Mainnet: it went from $${totalBalanceUsd} to $${totalWithoutOptimismUsd}`
      ).toBeLessThanOrEqual(TOTAL_BALANCE_TOLERANCE_USD)
    })

    await test.step('enable OP Mainnet', async () => {
      await sharedPages.settings.openNetworkDetails('OP Mainnet')
      await sharedPages.settings.setNetworkEnabled(true)
      await sharedPages.dashboard.navigateToDashboard()
    })

    await test.step('its tokens and their value are back', async () => {
      // Polled, as OP Mainnet's tokens can load a moment after the list shows as loaded
      await expect
        .poll(
          async () =>
            Object.keys(
              await sharedPages.dashboard.getNetworkTokenUsdValues(OPTIMISM_CHAIN_ID)
            ).sort(),
          { message: 'The tokens on OP Mainnet once it is enabled again' }
        )
        .toEqual(Object.keys(optimismTokenUsdValues).sort())
      const totalWithOptimismUsd = await sharedPages.dashboard.getTotalBalanceUsd()
      expect(
        Math.abs(totalWithOptimismUsd - totalBalanceUsd),
        `The total counts the tokens on OP Mainnet again: it was $${totalBalanceUsd} at first, and is $${totalWithOptimismUsd} now`
      ).toBeLessThanOrEqual(TOTAL_BALANCE_TOLERANCE_USD)
    })
  })
})
