import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { SpeculosDevice } from 'libs/speculos-device/device'

import { expect, test } from '@playwright/test'

import type Token from 'interfaces/token'
import type { PageManager } from 'pages/utils/page_instances'
import type { BroadcastMode } from 'utils/broadcastMock'

const SIGN_SCREEN_READY_TIMEOUT_MS = 30000

export async function runSimpleTransferFlow({
  pages,
  sendToken,
  recipientAddress,
  feeToken,
  payWithGasTank,
  feePayerAddress,
  message,
  assertNoInitialTx = false,
  expectFirstTimeRecipient = false,
  holdProceedButton,
  ledgerSimulatorControls = undefined,
  broadcast = 'mocked'
}: {
  pages: PageManager
  sendToken: Token
  recipientAddress: string
  feeToken: Token
  payWithGasTank: boolean
  feePayerAddress?: string
  message: string
  assertNoInitialTx?: boolean
  // Only for an unknown recipient with no earlier send, which asks for a hold to proceed
  expectFirstTimeRecipient?: boolean
  holdProceedButton?: boolean
  ledgerSimulatorControls?: SpeculosDevice
  broadcast?: BroadcastMode
}) {
  if (assertNoInitialTx) {
    await test.step('assert no transaction on Activity tab', async () => {
      await pages.dashboard.checkNoTransactionOnActivityTab()
    })
  }

  await test.step('start send transfer', async () => {
    await pages.transfer.navigateToTransfer()
  })

  await test.step('add transfer amount', async () => {
    await pages.transfer.fillAmount(sendToken)
  })

  await test.step('add recipient address', async () => {
    await pages.transfer.fillRecipient(recipientAddress)
  })

  if (expectFirstTimeRecipient) {
    await test.step('assert first time recipient warning and hold to proceed', async () => {
      await pages.transfer.expectFirstTimeRecipientHold()
    })
  }

  const broadcastMode = await test.step('send transaction', async () =>
    pages.transfer.signSlowSpeedTransaction({
      feeToken,
      payWithGasTank,
      feePayerAddress,
      sendToken,
      message,
      ledgerSimulatorControls,
      holdProceedButton,
      broadcast
    }))

  await test.step('assert new transaction on Activity tab', async () => {
    await pages.transfer.checkSendTransactionOnActivityTab()
  })

  // A mocked transaction is not on any chain, so the explorer cannot show it
  const explorerStep = broadcastMode === 'mocked' ? test.step.skip : test.step
  await explorerStep('assert funds sent to recipient address on explorer', async () => {
    const viewTransactionLink = pages.basePage.page
      .getByTestId(selectors.dashboard.viewTransactionLink)
      .first()

    const viewTransactionTab = await pages.basePage.handleNewPage(viewTransactionLink)

    if (sendToken == tokens.usdc.optimism) {
      expect(viewTransactionTab.url()).toContain('optimistic.etherscan.io')
      // TODO: add assertions on optimism exploreer
    } else {
      expect(viewTransactionTab.url()).toContain('explorer.ambire.com')

      await pages.transfer.checkRecepientTransactionOnExplorer({
        newPage: viewTransactionTab,
        recepientAddress: recipientAddress
      })
    }
  })

  await test.step('check new transaction on Transaction history page', async () => {
    await pages.settings.openAnySettingsPage('Transaction history', '/transactions')

    // assert transaction
    const firstSendTransaction = pages.basePage.page
      .locator(selectors.settings.transactionHistory.transactionSendText)
      .first()
    const firstConfirmedPill = pages.basePage.page
      .locator(selectors.settings.transactionHistory.confirmedTransactionPill)
      .first()

    await expect(firstSendTransaction).toContainText('Send')
    await expect(firstConfirmedPill).toContainText('Confirmed')
  })
}

export async function runBatchTransferFlow({
  pages,
  sendToken,
  recipientAddress,
  ledgerSimulatorControls = undefined,
  broadcast = 'mocked'
}: {
  pages: PageManager
  sendToken: Token
  recipientAddress: string
  ledgerSimulatorControls?: SpeculosDevice | undefined
  broadcast?: BroadcastMode
}) {
  await test.step('start monitoring requests', async () => {
    await pages.transfer.monitorRequests()
  })

  await test.step('start send transfer', async () => {
    await pages.transfer.navigateToTransfer()
  })

  await test.step('add first transaction', async () => {
    await pages.transfer.fillAmount(sendToken)
    await pages.transfer.fillRecipient(recipientAddress)
    await pages.transfer.addToBatch()
  })

  await test.step('add more transaction', async () => {
    await pages.transfer.click(selectors.addMoreButton)
  })

  await test.step('add second transaction', async () => {
    await pages.transfer.fillAmount(sendToken)
    await pages.transfer.fillRecipient(recipientAddress)
    await pages.transfer.addToBatch()
  })

  await test.step('go to dashboard, open AccountOp screen and sign', async () => {
    const actionWindow = await pages.transfer.openBatchSignScreen()

    // A brand-new recipient address makes the app show a warning banner on this screen, which
    // turns the sign button into a hold-to-sign button (testID `proceed-btn`, see Footer.web.tsx)
    // instead of the regular one-click button (testID `transaction-button-sign`). Whether the app
    // already knows `recipientAddress` depends on the account's history, so both are handled here.
    // The banners are known once the transaction is checked, which is when the button is enabled.
    const holdToSignButton = actionWindow.getByTestId(selectors.transaction.proceedBtn)
    const regularSignButton = actionWindow.getByTestId(selectors.signTransactionButton)
    const signButton = holdToSignButton.or(regularSignButton).first()
    await expect(signButton).toBeVisible({ timeout: SIGN_SCREEN_READY_TIMEOUT_MS })
    await expect(signButton).not.toHaveAttribute('aria-disabled', 'true', {
      timeout: SIGN_SCREEN_READY_TIMEOUT_MS
    })
    const isHoldToSign = await holdToSignButton.isVisible()

    await pages.transfer.signTransaction({
      signPage: actionWindow,
      signButton: isHoldToSign ? holdToSignButton : regularSignButton,
      holdToSign: isHoldToSign,
      broadcastMode: broadcast,
      successLocator: actionWindow.getByTestId(selectors.transaction.explorer.txnSignedStep),
      beforeSignClick: async () => {
        await ledgerSimulatorControls?.resetEvents()
      },
      afterSignClick: async () => {
        if (!ledgerSimulatorControls) return

        // It waits for the transaction details to show on the Ledger simulator first
        await ledgerSimulatorControls.signSmartAccountTransaction()
      }
    })

    await expect(actionWindow.getByTestId(selectors.txnConfirmed)).toBeVisible({
      timeout: 20000
    })

    await pages.transfer.checkRecepientTransactionOnExplorer({
      newPage: actionWindow,
      recepientAddress: recipientAddress,
      options: { expectedTransactionsCount: 2 }
    })
  })

  await test.step('stop monitoring requests and expect no uncategorized requests to be made', async () => {
    const { uncategorized } = pages.transfer.getCategorizedRequests()
    pages.transfer.stopMonitorRequests()
    // NOTE: If we have a Ledger simulator, there will be some additional requests made to the simulator during the signing flow,
    // so we can't assert that there are no uncategorized requests in that case,
    // but if we don't have a Ledger simulator, then we expect no uncategorized requests to be made.
    if (!ledgerSimulatorControls) expect(uncategorized.length).toBeLessThanOrEqual(0)
  })
}
