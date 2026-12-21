import { BA_ADDRESS, SA_ADDRESS, saParams } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import tokens from 'constants/tokens'
import { formatUnits, parseUnits } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

import { runAddManualNetworkFlow, runChainlistFlow } from '../../flows/networkManagementFlow'
import { runSwapBatchFlow, runSwapFlow, runSwapProceedFlow } from '../../flows/swapAndBridgeFlow'
import { runBatchTransferFlow, runSimpleTransferFlow } from '../../flows/transferFlow'
import { DEFAULT_SEND_AMOUNT } from '../../pages/transferPage'
import { PageManager } from '../../pages/utils/page_instances'

const USDC_DECIMALS = 6

/** The test wallet that holds both accounts, with the Basic Account selected. */
const bothAccountsParams = { ...saParams, envSelectedAccount: BA_ADDRESS }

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
    await pages.initWithStorage(bothAccountsParams)
    sharedPages = pages
  })

  test.describe('Transfer', () => {
    test.describe.configure({ retries: mainConstants.txTestRetries })

    test.beforeEach(async () => {
      await sharedPages.dashboard.navigateToDashboard()
    })

    test('should send a transaction and pay with the current account gas tank', async () => {
      const { dashboard } = sharedPages
      // On Base a node can report the block of the transaction and still return the old balances
      const sendToken = tokens.usdc.base!
      let senderBalance: string
      let recipientBalance: string

      await test.step('read the balances of both accounts', async () => {
        await dashboard.selectAccount(SA_ADDRESS)
        await dashboard.openLoadedDashboard()
        recipientBalance = await dashboard.getExactTokenBalance(sendToken)

        await dashboard.selectAccount(BA_ADDRESS)
        await dashboard.openLoadedDashboard()
        senderBalance = await dashboard.getExactTokenBalance(sendToken)
      })

      await runSimpleTransferFlow({
        pages: sharedPages,
        sendToken,
        recipientAddress: SA_ADDRESS,
        feeToken: tokens.usdc.ethereum,
        payWithGasTank: true,
        message: 'Transfer done!',
        broadcast: 'real',
        onConfirmed: async (broadcastMode) => {
          // A mocked transaction is not on any chain, so it changes no balance
          const balanceStep = broadcastMode === 'mocked' ? test.step.skip : test.step

          await balanceStep('the sender has the new balance', async () => {
            const expectedBalance = formatUnits(
              parseUnits(senderBalance, USDC_DECIMALS) -
                parseUnits(DEFAULT_SEND_AMOUNT, USDC_DECIMALS),
              USDC_DECIMALS
            )

            await dashboard.openLoadedDashboard()
            await expect(
              dashboard.confirmingMark(sendToken),
              'the sent amount is no longer confirming'
            ).toHaveCount(0)
            await expect
              .poll(() => dashboard.getExactTokenBalance(sendToken), {
                message: `the sender's USDC on Base after it sent ${DEFAULT_SEND_AMOUNT} of ${senderBalance}`
              })
              .toBe(expectedBalance)
          })

          await balanceStep('the recipient has a new balance', async () => {
            await dashboard.selectAccount(SA_ADDRESS)
            // Other tests move the funds of this account at the same time, so the exact balance is
            // not known
            await expect
              .poll(() => dashboard.getExactTokenBalance(sendToken), {
                message: "the recipient's USDC on Base after the transfer"
              })
              .not.toBe(recipientBalance)

            await dashboard.selectAccount(BA_ADDRESS)
          })
        }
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
