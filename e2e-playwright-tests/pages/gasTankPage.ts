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
    // The Gas Tank is the first row of the Tokens tab, so it is hidden while another tab is open
    await this.click(selectors.dashboard.tokensTabButton)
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
    // Switching to dollars takes a few milliseconds for the controller to update,
    // and if the amount is filled at the same time, sometimes the amount is not set in the UI or in the controller.
    await this.switchAmountFieldToDollars()

    // Amount
    const amountField = this.page.getByTestId(selectors.transaction.amountField)
    await expect(amountField).toBeEnabled()
    await amountField.fill(amount)
    // The app enables Proceed once its background has the amount, and ignores a press before that
    await this.expectButtonEnabled(selectors.transaction.proceedBtn)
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
