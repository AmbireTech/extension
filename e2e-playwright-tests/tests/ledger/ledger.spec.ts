import { KEYSTORE_PASS, ledgerBaParams, ledgerSaParams, SA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { test } from 'fixtures/pageObjects' // your extended test with auth
import { runSwapFlow, runSwapProceedFlow } from 'flows/swapAndBridgeFlow'
import { runBatchTransferFlow, runSimpleTransferFlow } from 'flows/transferFlow'

import { expect } from '@playwright/test'

import { SpeculosDevice } from '../../libs/speculos-device/device'

const LEDGER_EMULATOR_HTTP_URL = process.env.LEDGER_EMULATOR_HTTP_URL

test.describe('ledger', { tag: '@ledgerTests' }, () => {
  test.setTimeout(600000)

  // The emulator keeps its settings for the whole run, and any test may run first or alone
  test.beforeAll(async () => {
    await new SpeculosDevice({ baseUrl: LEDGER_EMULATOR_HTTP_URL }).enableBlindSigning()
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  // Without storage tests
  test('ledger without storage - import account', async ({ pages }) => {
    await test.step('init without storage', async () => {
      await pages.initWithoutStorage()
    })

    const page = pages.auth.page

    await test.step('start importing existing Ledger accounts in our Onboarding flow', async () => {
      await page.getByTestId(selectors.getStarted.importExistingAccBtn).click()
      await page.getByTestId(selectors.importMethodLedger).click()

      await page.getByTestId(selectors.getStarted.enterPassField).fill(KEYSTORE_PASS)
      await page.getByTestId(selectors.getStarted.repeatPassField).fill(KEYSTORE_PASS)
      await page.getByTestId(selectors.getStarted.createKeystorePassBtn).click()
    })

    await test.step('import first account', async () => {
      const firstLedgerAccount = page.getByTestId(
        `add-account-${mainConstants.addresses.ledgerAccount1}`
      )
      await expect(firstLedgerAccount).toBeVisible({ timeout: 10000 })

      // The copy button shifts and the bot clicks right on it instead of importing the account
      await expect(page.getByText('Resolving domain')).toHaveCount(0, { timeout: 30000 })

      await firstLedgerAccount.click()
      await page.getByTestId(selectors.getStarted.importAccountButton).click()
      await page.getByTestId(selectors.getStarted.saveAndContinueBtn).click()
      // Proceed adds the account - leaving before it is added would cut it short
      await expect(page.getByTestId(selectors.getStarted.personalizeAccountsHeader)).toBeHidden({
        timeout: 30000
      })
    })

    await test.step('make sure account is imported', async () => {
      await page.waitForTimeout(1000)
      await pages.auth.goToDashboard()
      await page.getByTestId(selectors.accountSelectBtn).click()

      const partAddress = mainConstants.addresses.ledgerAccount1.slice(0, 10)

      await expect(page.getByText(partAddress)).toBeVisible()
    })
  })

  // Basic Account with storage tests
  test('ledger BA - should have balance on the dashboard', async ({ pages }) => {
    await test.step('init BA storage', async () => {
      await pages.initWithStorage(ledgerBaParams)
    })

    await test.step('check balance in account', async () => {
      await pages.dashboard.checkBalanceInAccount()
    })
  })

  test('ledger BA - sign message', async ({ pages }) => {
    await test.step('init BA storage', async () => {
      await pages.initWithStorage(ledgerBaParams)
    })

    await test.step('sign message', async () => {
      const ledgerSimulatorControls = new SpeculosDevice({ baseUrl: LEDGER_EMULATOR_HTTP_URL })
      const message = 'Hello, Ambire!'

      await pages.signMessage.signMessage(message, 'plain', ledgerSimulatorControls)
    })
  })

  // Smart Account with storage tests
  test('ledger SA - should batch multiple transfer transactions', async ({ pages }) => {
    await test.step('init SA storage', async () => {
      await pages.initWithStorage(ledgerSaParams)
    })

    await test.step('batch multiple transfer transactions', async () => {
      const ledgerSimulatorControls = new SpeculosDevice({
        baseUrl: LEDGER_EMULATOR_HTTP_URL
      })

      const sendToken = tokens.usdc.base
      const recipientAddress = SA_ADDRESS

      await runBatchTransferFlow({
        pages,
        sendToken,
        recipientAddress,
        ledgerSimulatorControls,
        broadcast: 'mocked'
      })
    })
  })

  test('ledger SA - should "proceed" Bridge from the Pending Route component with a Smart Account', async ({
    pages
  }) => {
    await test.step('init SA storage', async () => {
      await pages.initWithStorage(ledgerSaParams)
    })

    await test.step('proceed Bridge from the Pending Route component with a Smart Account', async () => {
      const ledgerSimulatorControls = new SpeculosDevice({
        baseUrl: LEDGER_EMULATOR_HTTP_URL
      })

      // The account is deployed on Base, so one signature is enough, while on a network without it
      // the device signs twice. The broadcast is mocked, so the Base balance is never spent
      const sendToken = tokens.usdc.base
      const receiveToken = tokens.usdc.optimism
      const bridgeAmount = 0.01

      await runSwapFlow({
        pages,
        sendToken,
        receiveToken,
        bridgeAmount,
        assertNoInitialTx: true,
        ledgerSimulatorControls,
        broadcast: 'mocked'
      })
    })
  })

  test.describe('sends a transaction', { tag: '@tx' }, () => {
    test.describe.configure({ retries: mainConstants.txTestRetries })

    // The Ledger BA has the same address as the BA, so it shares the BA's nonces
    test(
      'ledger BA - send transaction with native token',
      { tag: '@txBasicAccount' },
      async ({ pages }) => {
        await test.step('init BA storage', async () => {
          await pages.initWithStorage(ledgerBaParams)
        })

        await test.step('send transaction and pay with native token', async () => {
          const ledgerSimulatorControls = new SpeculosDevice({ baseUrl: LEDGER_EMULATOR_HTTP_URL })

          const sendToken = tokens.usdc.optimism
          const feeToken = tokens.eth.optimism
          const recipientAddress = SA_ADDRESS
          const message = 'Transfer done!'

          await runSimpleTransferFlow({
            pages,
            sendToken,
            recipientAddress,
            feeToken,
            payWithGasTank: false,
            message,
            assertNoInitialTx: true,
            ledgerSimulatorControls,
            broadcast: 'real'
          })
        })
      }
    )

    // Runs before the swap, which then meets no pending transaction
    test(
      'ledger SA - top up Gas Tank on Base',
      { tag: '@txLedgerSmartAccount' },
      async ({ pages }) => {
        await test.step('init SA storage', async () => {
          await pages.initWithStorage(ledgerSaParams)
        })

        await test.step('top up gas tank', async () => {
          const ledgerSimulatorControls = new SpeculosDevice({
            baseUrl: LEDGER_EMULATOR_HTTP_URL
          })

          const sendToken = tokens.usdc.base
          const message = 'Top up ready!'
          const topUpAmountUsd = await pages.gasTank.getTopUpAmountUsd()

          await pages.gasTank.topUpGasTank(sendToken, topUpAmountUsd)

          await pages.transfer.signSlowSpeedTransaction({
            sendToken,
            message,
            ledgerSimulatorControls,
            broadcast: 'real'
          })
        })

        await test.step('assert transaction visible', async () => {
          await pages.gasTank.checkSendTransactionOnActivityTab()
        })
      }
    )

    test(
      'ledger SA - should "proceed" Swap from the Pending Route component with a Smart Account',
      { tag: '@txLedgerSmartAccount' },
      async ({ pages }) => {
        await test.step('init SA storage', async () => {
          await pages.initWithStorage(ledgerSaParams)
        })

        await test.step('proceed Swap from the Pending Route component with a Smart Account', async () => {
          const ledgerSimulatorControls = new SpeculosDevice({
            baseUrl: LEDGER_EMULATOR_HTTP_URL
          })

          const { fromToken, toToken } = await pages.dashboard.orderTokensByUsdValue(
            tokens.usdc.base,
            tokens.wallet.base
          )
          const sendAmount = 0.01

          await runSwapProceedFlow({
            pages,
            fromToken,
            toToken,
            sendAmount,
            assertNoInitialTx: true,
            ledgerSimulatorControls,
            broadcast: 'real'
          })
        })
      }
    )
  })
})
