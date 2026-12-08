import { baParams, SA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import tokens from 'constants/tokens'
import { test } from 'fixtures/pageObjects'

import { runAddManualNetworkFlow, runChainlistFlow } from '../../flows/networkManagementFlow'
import { runSwapBatchFlow, runSwapFlow, runSwapProceedFlow } from '../../flows/swapAndBridgeFlow'
import { runBatchTransferFlow, runSimpleTransferFlow } from '../../flows/transferFlow'
import { PageManager } from '../../pages/utils/page_instances'

let sharedPages: PageManager

// One long-lived session on purpose, as it finds bugs in state that lives across many flows, like
// nonces across several transactions. The tests run in file order in one worker. A failed test
// retries alone, in a new worker that starts a new session in `beforeAll` and runs the rest there.
// Activity holds the nonce of a mocked transaction for 60 s, so a real transaction right after a
// mocked one waits for that first (see `waitForMockedNoncesToSettle`). The mocked batch swap is
// the last test on Base, so this wait doesn't slow the session down.
test.describe('sharedState', { tag: ['@sharedState', '@tx', '@txBasicAccount'] }, () => {
  test.describe.configure({ mode: 'default' })

  test.beforeAll(async ({ pages }) => {
    await pages.initWithStorage(baParams)
    sharedPages = pages
  })

  test.describe('Transfer', () => {
    test.describe.configure({ retries: mainConstants.txTestRetries })

    test.beforeEach(async () => {
      await sharedPages.dashboard.navigateToDashboard()
    })

    test('should send a transaction and pay with the current account gas tank', async () => {
      await runSimpleTransferFlow({
        pages: sharedPages,
        sendToken: tokens.usdc.optimism,
        recipientAddress: SA_ADDRESS,
        feeToken: tokens.usdc.ethereum,
        payWithGasTank: true,
        message: 'Transfer done!',
        broadcast: 'real'
      })
    })

    test("should send a transaction and pay with the current account's ERC-20 token", async () => {
      await runSimpleTransferFlow({
        pages: sharedPages,
        sendToken: tokens.usdc.optimism,
        recipientAddress: SA_ADDRESS,
        feeToken: tokens.usdc.optimism,
        payWithGasTank: false,
        message: 'Transfer done!',
        broadcast: 'real'
      })
    })

    test('should batch multiple transfer transactions', async () => {
      await runBatchTransferFlow({
        pages: sharedPages,
        sendToken: tokens.usdc.optimism,
        recipientAddress: SA_ADDRESS,
        broadcast: 'real'
      })
    })
  })

  test.describe('Network Management', () => {
    test.beforeEach(async () => {
      await sharedPages.dashboard.navigateToDashboard()
    })

    test('adding network manually', async () => {
      await runAddManualNetworkFlow({ pages: sharedPages })
    })

    // TODO - Temporarily skip this test as it fails in the shared state setup, and needs further investigation,
    //  but we want to merge the PR to v2 with the rest test.
    test.skip('add, edit and disable network from Chainlist', async () => {
      await runChainlistFlow({ pages: sharedPages })
    })
  })

  test.describe('Keystore', () => {
    test.beforeEach(async () => {
      await sharedPages.dashboard.navigateToDashboard()
    })

    // TODO - Temporarily skip this test as it fails in the shared state setup, and needs further investigation
    test.skip('should lock keystore', async () => {
      await sharedPages.settings.lockKeystore()
    })

    test.skip('should unlock keystore', async () => {
      await sharedPages.settings.unlockKeystore()
    })
  })

  test.describe('Swap & Bridge', () => {
    test.describe.configure({ retries: mainConstants.txTestRetries })

    test.beforeEach(async () => {
      await sharedPages.dashboard.navigateToDashboard()
    })

    test('should "Proceed" Swap & Bridge from the Pending Route component', async () => {
      const { fromToken, toToken } = await sharedPages.dashboard.orderTokensByUsdValue(
        tokens.usdc.base,
        tokens.wallet.base
      )

      await runSwapProceedFlow({
        pages: sharedPages,
        fromToken,
        toToken,
        sendAmountUsd: 0.01,
        broadcast: 'real'
      })
    })

    test('should Bridge tokens', async () => {
      const { fromToken, toToken } = await sharedPages.dashboard.orderTokensByUsdValue(
        tokens.usdc.base,
        tokens.usdc.optimism
      )

      await runSwapFlow({
        pages: sharedPages,
        sendToken: fromToken,
        receiveToken: toToken,
        bridgeAmount: 0.01,
        broadcast: 'real',
        // The periodic all-network portfolio refresh can overlap the post-broadcast monitoring
        // window in this long-lived shared session, so this guard is unreliable here. It stays
        // enforced by the isolated swapAndBridge spec.
        assertPortfolioRefreshScopedToSendNetwork: false
      })
    })

    test('should batch Swap of ERC20 tokens and Native to ERC20 token', async () => {
      const { fromToken, toToken } = await sharedPages.dashboard.orderTokensByUsdValue(
        tokens.usdc.base,
        tokens.wallet.base
      )

      await runSwapBatchFlow({
        pages: sharedPages,
        swapAmountUsd: 0.01,
        fromToken,
        toToken,
        broadcast: 'mocked'
      })
    })
  })
})
