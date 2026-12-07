import selectors from 'constants/selectors'

import { expect } from '@playwright/test'

import Token from '../interfaces/token'
import { BasePage, parseUsdAmount } from './basePage'

/** A Gas Tank balance in USD at or below which a top-up refills it */
const LOW_GAS_TANK_BALANCE_USD = 1
const LOW_BALANCE_TOP_UP_USD = '0.2'
// The smallest amount that stays above 0 USDC (6 decimals) after a small change in its price
const MINIMAL_TOP_UP_USD = '0.00001'

export class GasTankPage extends BasePage {
  async getCurrentBalance() {
    const amountText = await this.page.getByTestId(selectors.dashboardGasTankBalance).innerText()

    return parseUsdAmount(amountText)
  }

  /**
   * The USD amount for a Gas Tank top-up, read from the balance on the dashboard. A balance above
   * `LOW_GAS_TANK_BALANCE_USD` gets next to nothing, and a lower one gets refilled. Throws when the
   * balance cannot be read.
   */
  async getTopUpAmountUsd(): Promise<string> {
    const balanceUsd = await this.getCurrentBalance()

    if (!Number.isFinite(balanceUsd)) throw new Error('Could not read the Gas Tank balance')

    return balanceUsd > LOW_GAS_TANK_BALANCE_USD ? MINIMAL_TOP_UP_USD : LOW_BALANCE_TOP_UP_USD
  }

  async topUpGasTank(token: Token, amount: string) {
    await this.page.getByTestId(selectors.dashboardGasTankBalance).click()
    await this.page.getByTestId(selectors.topUpButton).click()

    await this.clickOnMenuToken(token)

    // Switch to dollar
    await this.page.getByTestId(selectors.flipIcon).click()

    // Switching to dollars takes a few milliseconds for the controller to update,
    // and if the amount is filled at the same time, sometimes the amount is not set in the UI or in the controller.
    await this.page.waitForTimeout(3000)

    // Amount
    const amountField = this.page.getByTestId(selectors.transaction.amountField)
    await amountField.isEnabled({ timeout: 30000 })
    await amountField.fill(amount)
    await this.page.waitForTimeout(1000)
  }

  async refreshUntilNewBalanceIsVisible(balance: number) {
    let retries = 15
    const oldBalance = balance
    let newBalance = await this.getCurrentBalance()

    while (newBalance <= oldBalance && retries > 0) {
      await this.page.getByTestId(selectors.refreshButton).click()
      await this.page.waitForTimeout(5000)

      newBalance = await this.getCurrentBalance()

      retries--
    }
    return newBalance
  }

  // TODO: move to dashboard page once POM is refactored
  async checkSendTransactionOnActivityTab() {
    await this.click(selectors.dashboard.activityTabButton)

    // open transaction modal
    const firstTransaction = this.page
      .locator(selectors.dashboard.transactionFuelGasTankText)
      .first()
    await firstTransaction.click()

    // assert, on the sheet itself and not on the hidden copy it measures its height with
    await expect(
      this.page.locator(selectors.dashboard.fuelGasTankTransactionPill).filter({ visible: true })
    ).toContainText('Fuel gas tank with')
    await expect(this.page.locator(selectors.dashboard.confirmedTransactionPill)).toContainText(
      'Confirmed'
    )
  }
}
