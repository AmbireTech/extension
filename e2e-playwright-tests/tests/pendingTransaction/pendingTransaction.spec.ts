import { BA_ADDRESS, baParams, LEDGER_ADDRESS, SA_ADDRESS, saParams } from 'constants/env'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { Interface, parseUnits, Transaction } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

import { PageManager } from '../../pages/utils/page_instances'
import {
  confirmMockedTransaction,
  getLastMockedTransaction,
  holdMockedTransactions
} from '../../utils/broadcastMock'
import { REQUEST_SCREEN_TIMEOUT } from '../../utils/requestWindow'

const SEND_TOKEN = tokens.usdc.optimism!
const SEND_TOKEN_DECIMALS = 6
const FEE_TOKEN = tokens.eth.optimism!
const AMOUNT = '0.001'
const OTHER_AMOUNT = '0.002'

const ERC20 = new Interface(['function transfer(address to, uint256 amount)'])
const EMPTY_CALL_DATA = '0x'
// Nodes refuse a transaction that takes the place of a pending one unless both fees rise this much
const MIN_FEE_INCREASE_BPS = 1250n
const BPS = 10000n

const TOO_LOW_FEE_GWEI = '0.000000001'
const CUSTOM_FEE_GWEI = '1'
const TOO_LOW_FEE_TEXT = /To speed up your transaction, enter at least [\d.]+ GWEI/
const PENDING_TRANSACTION_TEXT = 'Pending transaction detected'

const SMART_ACCOUNT_FEE_PAYER: string | undefined = saParams.parsedKeystoreAccounts.find(
  ({ addr }: { addr: string }) => addr !== SA_ADDRESS
)?.addr

/** Fills the Send form and opens its sign step, with the fee paid in ETH by `feePayer`. */
const prepareTransfer = async (
  { transfer }: PageManager,
  { recipient, amount, feePayer }: { recipient: string; amount: string; feePayer: string }
) => {
  await transfer.navigateToTransfer()
  await transfer.fillForm(SEND_TOKEN, recipient, amount)
  await transfer.proceedToSign()
  await transfer.selectFeeToken(feePayer, FEE_TOKEN, false)
}

/** Sends a transfer that stays pending until the test confirms it. */
const sendPendingTransfer = async (
  pages: PageManager,
  transferParams: Parameters<typeof prepareTransfer>[1]
) => {
  const { context } = pages.basePage
  await prepareTransfer(pages, transferParams)
  await pages.basePage.mockBroadcast('The test decides when a transaction confirms')
  holdMockedTransactions(context)
  await pages.transfer.signPendingTransfer()

  return getLastMockedTransaction(context, 1)
}

const expectTransfer = (transaction: Transaction, recipient: string, amount: string) => {
  expect(transaction.to, 'the called contract').toBe(SEND_TOKEN.address)
  expect(transaction.value, 'the ETH sent with the transfer').toBe(0n)
  expect(
    ERC20.decodeFunctionData('transfer', transaction.data).toArray(),
    'the recipient and the amount'
  ).toEqual([recipient, parseUnits(amount, SEND_TOKEN_DECIMALS)])
}

/** Fails unless the network would accept `next` in the place of the pending `previous`. */
const expectReplaces = (next: Transaction, previous: Transaction) => {
  const getMinFee = (fee: bigint | null) => (fee! * (BPS + MIN_FEE_INCREASE_BPS)) / BPS

  expect(next.from, 'the sender').toBe(previous.from)
  expect(next.nonce, 'the nonce').toBe(previous.nonce)
  expect(next.maxFeePerGas, 'the max fee').toBeGreaterThanOrEqual(getMinFee(previous.maxFeePerGas))
  expect(next.maxPriorityFeePerGas, 'the priority fee').toBeGreaterThanOrEqual(
    getMinFee(previous.maxPriorityFeePerGas)
  )
}

// Each test starts a fresh wallet, as Activity keeps its rows and holds a nonce after it confirms
test.describe('pendingTransaction', { tag: '@pendingTransaction' }, () => {
  test.afterEach(async ({ pages }) => {
    await pages.basePage?.context.close()
  })

  test('a Basic Account speeds up a pending transfer and then cancels it', async ({ pages }) => {
    await pages.initWithStorage(baParams)
    const { basePage, dappRequest, dashboard } = pages

    const transfer = await test.step('send a transfer that stays pending', async () => {
      const sent = await sendPendingTransfer(pages, {
        recipient: SA_ADDRESS,
        amount: AMOUNT,
        feePayer: BA_ADDRESS
      })
      expectTransfer(sent, SA_ADDRESS, AMOUNT)

      await expect(dashboard.confirmingMark(SEND_TOKEN)).toContainText(`-${AMOUNT}`)
      await dashboard.expectSingleActivityRow('Pending', 'Send')

      return sent
    })

    const speedUp = await test.step('speed it up', async () => {
      const signScreen = await dashboard.openReplacement(
        selectors.dashboard.speedUpPendingTransactionButton
      )

      await test.step('a fee below the minimum cannot be saved', async () => {
        const { sheet, maxFeeField, saveButton } = await dappRequest.openCustomFeeSheet(signScreen)
        await maxFeeField.fill(TOO_LOW_FEE_GWEI)
        await expect(sheet.getByText(TOO_LOW_FEE_TEXT).filter({ visible: true })).toBeVisible()
        await expect(saveButton).toHaveAttribute('aria-disabled', 'true')

        await maxFeeField.fill(CUSTOM_FEE_GWEI)
        await saveButton.click()
        await expect(dappRequest.customFeeMark(signScreen)).toBeVisible()
      })

      await test.step('Reset removes the custom fee', async () => {
        await dappRequest.openCustomFeeSheet(signScreen)
        await signScreen.getByTestId(selectors.transaction.resetCustomGasButton).click()
        await expect(dappRequest.customFeeMark(signScreen)).toBeHidden()
      })

      await dappRequest.signAndClose(signScreen)
      const sent = getLastMockedTransaction(basePage.context, 2)
      expectTransfer(sent, SA_ADDRESS, AMOUNT)
      expectReplaces(sent, transfer)
      await dashboard.expectSingleActivityRow('Speeding up', 'Send')

      return sent
    })

    const cancel = await test.step('cancel the speed up', async () => {
      const signScreen = await dashboard.openReplacement(
        selectors.dashboard.cancelPendingTransactionButton
      )
      await dappRequest.signAndClose(signScreen)

      const sent = getLastMockedTransaction(basePage.context, 3)
      expect(sent.data, 'the call data of the cancel').toBe(EMPTY_CALL_DATA)
      expect(sent.value, 'the ETH sent with the cancel').toBe(0n)
      expectReplaces(sent, speedUp)
      await dashboard.expectSingleActivityRow('Canceling', 'Cancel')

      return sent
    })

    await test.step('after the cancel confirms, nothing is pending', async () => {
      confirmMockedTransaction(basePage.context, cancel)

      await dashboard.expectSingleActivityRow('Confirmed', 'Cancel')
      await dashboard.navigateToDashboard()
      await expect(
        dashboard.page.getByTestId(
          selectors.dashboard.tokenUsdValue(SEND_TOKEN.address, SEND_TOKEN.chainId)
        )
      ).toBeVisible()
      await expect(dashboard.confirmingMark(SEND_TOKEN)).toBeHidden()
    })
  })

  test('a speed up of a Smart Account transfer reuses its signature', async ({ pages }) => {
    if (!SMART_ACCOUNT_FEE_PAYER) {
      throw new Error(
        `SA_ACCOUNTS has to hold a second account next to ${SA_ADDRESS} to pay the fee`
      )
    }

    await pages.initWithStorage(saParams)
    const { basePage, dappRequest, dashboard } = pages

    const transfer = await test.step('send a transfer that stays pending', async () => {
      const sent = await sendPendingTransfer(pages, {
        recipient: SMART_ACCOUNT_FEE_PAYER,
        amount: AMOUNT,
        feePayer: SMART_ACCOUNT_FEE_PAYER
      })
      expect(sent.from, 'the sender').toBe(SMART_ACCOUNT_FEE_PAYER)
      await dashboard.expectSingleActivityRow('Pending', 'Send')

      return sent
    })

    const speedUp = await test.step('speed it up', async () => {
      const signScreen = await dashboard.openReplacement(
        selectors.dashboard.speedUpPendingTransactionButton
      )
      await dappRequest.signAndClose(signScreen)

      const sent = getLastMockedTransaction(basePage.context, 2)
      expectReplaces(sent, transfer)
      // A new signature would use the next nonce of the Smart Account, and both transfers could run
      expect(sent.to, 'the called contract').toBe(transfer.to)
      expect(sent.data, 'the signed call data').toBe(transfer.data)
      await dashboard.expectSingleActivityRow('Speeding up', 'Send')

      return sent
    })

    await test.step('the speed up confirms', async () => {
      confirmMockedTransaction(basePage.context, speedUp)
      await dashboard.expectSingleActivityRow('Confirmed', 'Send')
    })
  })

  test('a new transfer replaces a pending one from the Send form', async ({ pages }) => {
    await pages.initWithStorage(baParams)
    const { basePage, dashboard, transfer } = pages
    const signButton = transfer.page.getByTestId(selectors.signButton)

    const replaced = await test.step('send transfer A, which stays pending', async () => {
      const sent = await sendPendingTransfer(pages, {
        recipient: SA_ADDRESS,
        amount: AMOUNT,
        feePayer: BA_ADDRESS
      })
      expectTransfer(sent, SA_ADDRESS, AMOUNT)

      return sent
    })

    await test.step('transfer B cannot be signed while A is pending', async () => {
      await prepareTransfer(pages, {
        recipient: LEDGER_ADDRESS,
        amount: OTHER_AMOUNT,
        feePayer: BA_ADDRESS
      })
      await expect(
        transfer.page.getByText(PENDING_TRANSACTION_TEXT, { exact: true }).filter({ visible: true })
      ).toBeVisible({ timeout: REQUEST_SCREEN_TIMEOUT })
      await expect(signButton).toHaveAttribute('aria-disabled', 'true')
    })

    const replacement = await test.step('Replace pending sends B in the place of A', async () => {
      await transfer.page.getByTestId(selectors.transaction.replacePendingButton).click()
      await transfer.signPendingTransfer()

      const sent = getLastMockedTransaction(basePage.context, 2)
      expectTransfer(sent, LEDGER_ADDRESS, OTHER_AMOUNT)
      expectReplaces(sent, replaced)

      return sent
    })

    await test.step('after B confirms, Activity shows only B', async () => {
      confirmMockedTransaction(basePage.context, replacement)

      await dashboard.expectSingleActivityRow('Confirmed', 'Send')
      await expect(await dashboard.openActivityDetails()).toContainText(OTHER_AMOUNT)
    })
  })
})
