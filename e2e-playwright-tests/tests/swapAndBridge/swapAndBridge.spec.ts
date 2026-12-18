import { SA_ADDRESS, saParams } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import tokens from 'constants/tokens'
import { test } from 'fixtures/pageObjects'
import { runSwapBatchFlow, runSwapFlow, runSwapProceedFlow } from 'flows/swapAndBridgeFlow'

// Like the other transaction tests. The test ends once the source chain confirms the transaction,
// so it does not wait for the bridge to deliver the tokens
const BRIDGE_TEST_TIMEOUT_MS = 120000

// The batch is checked again when the second swap is added, so the first swap must still pass
// then. Tiny swaps go through near-empty pools, where one trade by anyone moves the price past the
// slippage limit. From ~$2 up, every provider prices USDC to USDT through deep pools
const BATCH_SWAP_AMOUNT_USD = 2

// These tests only fill in the form, which resets when Swap & Bridge opens again, so each worker
// sets up the wallet once and the tests share it, each in a new tab
test.describe('swapAndBridge Smart Account', { tag: '@swapAndBridge' }, () => {
  test.use({ sharedStorage: saParams })

  // These are pure UI/UX checks that don't submit a transaction. Each page-object method below
  // self-resets the form via openSwapAndBridge() (which reloads when already on the page), so they
  // can safely share a single extension instance and run as sub-steps of one test instead of
  // bootstrapping a fresh isolated environment for every assertion.
  test('Swap & Bridge UI/UX checks with a Smart Account', async ({ sharedPages: pages }) => {
    test.setTimeout(180000)

    await test.step('should switch from token amount to USD value and vise-versa', async () => {
      await pages.swapAndBridge.switchUSDValueOnSwapAndBridge(tokens.dai.optimism, 0.2)
      await pages.swapAndBridge.switchUSDValueOnSwapAndBridge(tokens.usdc.base, 0.2)
    })

    await test.step('should switch tokens', async () => {
      await pages.swapAndBridge.openSwapAndBridge()
      await pages.swapAndBridge.prepareSwapAndBridge(null, tokens.usdc.base, tokens.wallet.base)
      await pages.swapAndBridge.switchTokensOnSwapAndBridge()
    })

    await test.step('should do MAX token "From" amount', async () => {
      await pages.swapAndBridge.verifySendMaxTokenAmount(tokens.dai.optimism)
      await pages.swapAndBridge.verifySendMaxTokenAmount(tokens.usdc.base)
    })

    await test.step('should find token that already exists within the "Receive" list', async () => {
      await pages.swapAndBridge.verifyDefaultReceiveToken(tokens.usdc.base, tokens.wallet.base)
      await pages.swapAndBridge.verifyDefaultReceiveToken(tokens.eth.base, tokens.wallet.base)
    })

    await test.step('import a token by address that is NOT in the default "Receive" list returns error', async () => {
      await pages.swapAndBridge.verifyNonDefaultReceiveToken(
        tokens.eth.ethereum,
        tokens.wcres.ethereum
      )
    })

    await test.step('should accept amount starting with zeros like "00.01"', async () => {
      await pages.swapAndBridge.prepareSwapAndBridge(0.1, tokens.dai.optimism, tokens.usdc.optimism)
      await pages.swapAndBridge.enterNumber('00.01', true)
    })

    await test.step('should accept amount starting with point like ".01"', async () => {
      await pages.swapAndBridge.prepareSwapAndBridge(0.1, tokens.dai.optimism, tokens.usdc.optimism)
      await pages.swapAndBridge.enterNumber('.01', true)
    })

    await test.step('should not accept chars as amount', async () => {
      await pages.swapAndBridge.prepareSwapAndBridge(0.1, tokens.dai.optimism, tokens.usdc.optimism) // ~ 0.1$
      await pages.swapAndBridge.enterNumber('abc', true)
    })
  })

  test('should auto-refresh active route after 60s during Swap & Bridge with a Smart Account', async ({
    sharedPages: pages
  }) => {
    const usdc = tokens.usdc.base
    const wallet = tokens.wallet.base

    await pages.swapAndBridge.prepareSwapAndBridge(0.1, usdc, wallet) // ~ 0.1$
    await pages.swapAndBridge.verifyAutoRefreshRoute()
  })

  test('should select a different route when Swap & Bridge with a Smart Account', async ({
    sharedPages: pages
  }) => {
    const usdc = tokens.usdc.base
    const wallet = tokens.wallet.base

    await pages.swapAndBridge.prepareSwapAndBridge(0.01, usdc, wallet) // ~ 0.1$
    await pages.swapAndBridge.clickOnSecondRoute()
  })
})

// These tests change the wallet's state (a batch, transactions on Activity), so each one starts
// from a new setup
test.describe('swapAndBridge Smart Account', { tag: '@swapAndBridge' }, () => {
  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(saParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('should "reject" (ie cancel) Swap & Bridge from the Pending Route component with a Smart Account', async ({
    pages
  }) => {
    const usdc = tokens.usdc.base
    const wallet = tokens.wallet.base
    await pages.swapAndBridge.openSwapAndBridge()
    await pages.swapAndBridge.prepareSwapAndBridge(1, usdc, wallet) // ~ 0,1$
    await pages.swapAndBridge.rejectTransaction()
  })

  test.describe('sends a transaction', { tag: ['@tx', '@txSmartAccount'] }, () => {
    test.describe.configure({ retries: mainConstants.txTestRetries })

    test('should "proceed" Swap & Bridge from the Pending Route component with a Smart Account', async ({
      pages
    }) => {
      const { fromToken, toToken } = await pages.dashboard.orderTokensByUsdValue(
        tokens.usdc.base,
        tokens.wallet.base
      )

      await runSwapProceedFlow({
        pages,
        fromToken,
        toToken,
        sendAmountUsd: 0.01,
        assertNoInitialTx: true,
        broadcast: 'real',
        // The only real transaction that picks the Smart Account's own Gas Tank. The others take
        // the app's default, which turns to ETH as soon as the account holds ETH on the chain
        feeOption: { paidByAddress: SA_ADDRESS, token: tokens.usdc.ethereum, onGasTank: true }
      })
    })

    test('should Bridge tokens with a Smart Account', async ({ pages }) => {
      test.setTimeout(BRIDGE_TEST_TIMEOUT_MS)
      const { fromToken, toToken } = await pages.dashboard.orderTokensByUsdValue(
        tokens.usdc.base,
        tokens.usdc.optimism
      )

      await runSwapFlow({
        pages,
        sendToken: fromToken,
        receiveToken: toToken,
        bridgeAmount: 0.01,
        assertNoInitialTx: true,
        broadcast: 'real'
      })
    })
  })

  test('should batch Swap of ERC20 tokens and Native to ERC20 token with a Smart Account', async ({
    pages
  }) => {
    await runSwapBatchFlow({
      pages,
      swapAmountUsd: BATCH_SWAP_AMOUNT_USD,
      fromToken: tokens.usdc.base,
      toToken: tokens.usdt.base,
      broadcast: 'mocked'
    })
  })
})
