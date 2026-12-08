import { SpeculosDevice } from 'libs/speculos-device/device'

import { expect, test } from '@playwright/test'

import type Token from 'interfaces/token'
import type { FeeOption } from 'pages/basePage'
import type { PageManager } from 'pages/utils/page_instances'
import type { BroadcastMode } from 'utils/broadcastMock'

export async function runSwapFlow({
  pages,
  sendToken,
  receiveToken,
  bridgeAmount,
  // Success copy rotates across several titles; keep this in sync with getSwapCompletedMessage.ts
  // if awaitConfirmation is enabled and you assert a specific message.
  message = 'Mission accomplished.',
  assertNoInitialTx = false,
  assertPortfolioRefreshScopedToSendNetwork = true,
  ledgerSimulatorControls,
  broadcast = 'mocked'
}: {
  pages: PageManager
  sendToken: Token
  receiveToken: Token
  bridgeAmount: number
  message?: string
  assertNoInitialTx?: boolean
  // Set to false in shared state, where the periodic all-network portfolio refresh makes this
  // post-broadcast guard unreliable (see signSlowSpeedTransaction for the full explanation).
  assertPortfolioRefreshScopedToSendNetwork?: boolean
  ledgerSimulatorControls?: SpeculosDevice
  broadcast?: BroadcastMode
}) {
  if (assertNoInitialTx) {
    await test.step('assert no transaction on Activity tab', async () => {
      await pages.dashboard.checkNoTransactionOnActivityTab()
    })
  }

  await test.step('prepare bridge transaction', async () => {
    await pages.swapAndBridge.prepareBridgeTransaction(bridgeAmount, sendToken, receiveToken)
  })

  await test.step('sign transaction', async () => {
    await pages.transfer.signSlowSpeedTransaction({
      sendToken,
      receiveToken,
      message,
      ledgerSimulatorControls,
      awaitConfirmation: false,
      assertPortfolioRefreshScopedToSendNetwork,
      broadcast
    })
  })

  await test.step('assert new transaction on Activity tab', async () => {
    // TODO: fix
    await pages.swapAndBridge.checkSendTransactionOnActivityTab()
  })
}

/** Batches two swaps of `swapAmountUsd` each and signs them. */
export async function runSwapBatchFlow({
  pages,
  swapAmountUsd,
  fromToken,
  toToken,
  broadcast = 'mocked'
}: {
  pages: PageManager
  swapAmountUsd: number
  fromToken: Token
  toToken: Token
  broadcast?: BroadcastMode
}) {
  await test.step('start monitoring requests', async () => {
    await pages.swapAndBridge.monitorRequests()
  })

  await test.step('add first swap to batch', async () => {
    await pages.swapAndBridge.prepareSwapAndBridge(swapAmountUsd, fromToken, toToken, 'fiat')
    await pages.swapAndBridge.batchAction()
  })

  await test.step('add second swap + sign', async () => {
    await pages.swapAndBridge.prepareSwapAndBridge(swapAmountUsd, fromToken, toToken, 'fiat')
    await pages.swapAndBridge.batchActionWithSign(fromToken, broadcast)
  })

  await test.step('stop monitoring requests and expect no uncategorized requests', async () => {
    const { uncategorized } = pages.swapAndBridge.getCategorizedRequests()
    pages.swapAndBridge.stopMonitorRequests()

    // log for easier debuggin
    console.log(`Uncategorized requests: ${uncategorized.length}`)
    expect(uncategorized.length).toBeLessThanOrEqual(0)
  })
}

export async function runSwapProceedFlow({
  pages,
  fromToken,
  toToken,
  sendAmountUsd,
  assertNoInitialTx = false,
  ledgerSimulatorControls,
  broadcast = 'mocked',
  feeOption
}: {
  pages: PageManager
  fromToken: Token
  toToken: Token
  sendAmountUsd: number
  assertNoInitialTx?: boolean
  ledgerSimulatorControls?: SpeculosDevice
  broadcast?: BroadcastMode
  feeOption?: FeeOption
}) {
  if (assertNoInitialTx) {
    await test.step('assert no transaction on Activity tab', async () => {
      await pages.dashboard.checkNoTransactionOnActivityTab()
    })
  }

  await test.step('prepare swap & bridge route', async () => {
    await pages.swapAndBridge.openSwapAndBridge()
    await pages.swapAndBridge.prepareSwapAndBridge(sendAmountUsd, fromToken, toToken, 'fiat')
  })

  await test.step('proceed and sign transaction', async () => {
    await pages.swapAndBridge.proceedTransaction(ledgerSimulatorControls, broadcast, feeOption)
  })

  await test.step('assert new transaction on Activity tab', async () => {
    // TODO: fix
    await pages.swapAndBridge.checkSendTransactionOnActivityTab()
  })
}
