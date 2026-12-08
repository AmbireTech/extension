import { saParams } from 'constants/env'
import mainConstants from 'constants/mainConstants'

import tokens from '../../constants/tokens'
import { test } from '../../fixtures/pageObjects'

test.describe('gasTank - Smart Account', { tag: ['@gasTank', '@tx', '@txSmartAccount'] }, () => {
  test.describe.configure({ retries: mainConstants.txTestRetries })
  test.setTimeout(80000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(saParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('top up Gas Tank on Base', async ({ pages }) => {
    const sendToken = tokens.usdc.base
    const message = 'Top up ready!'

    await test.step('assert no transaction on Activity tab', async () => {
      await pages.dashboard.checkNoTransactionOnActivityTab()
    })

    await test.step('top up gas tank', async () => {
      const topUpAmountUsd = await pages.gasTank.getTopUpAmountUsd()
      await pages.gasTank.topUpGasTank(sendToken, topUpAmountUsd)
      await pages.transfer.signSlowSpeedTransaction({
        sendToken,
        message,
        holdProceedButton: false,
        broadcast: 'real'
      })
    })

    await test.step('assert new transaction on Activity tab', async () => {
      // TODO: fix
      await pages.gasTank.checkSendTransactionOnActivityTab()
    })
  })
})
