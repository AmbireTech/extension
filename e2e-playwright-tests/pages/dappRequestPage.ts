import selectors from 'constants/selectors'

import { expect, Locator, Page } from '@playwright/test'

import { clickButtonThatClosesWindow, REQUEST_WINDOW_CLOSE_TIMEOUT } from '../utils/requestWindow'
import { BasePage } from './basePage'

const CUSTOM_FEE_PLACEHOLDER = '0'

/** The request windows that an app opens, other than connecting and signing a message. */
export class DappRequestPage extends BasePage {
  /** The button of the sign transaction screen that must be held down when the app or the recipient is flagged. */
  transactionHoldButton(requestWindow: Page) {
    return requestWindow.getByTestId(selectors.transaction.proceedBtn)
  }

  /** The button of the sign transaction screen that signs with one click. */
  transactionClickButton(requestWindow: Page) {
    return requestWindow.getByTestId(selectors.signTransactionButton)
  }

  /** The approve button of a request screen with the standard footer, such as add network or add token. */
  resolveButton(requestWindow: Page) {
    return requestWindow.getByTestId(selectors.actionRequestResolveButton)
  }

  /** The mark of the fee speed select while a fee that the user typed is in use. */
  customFeeMark(signScreen: Page) {
    return signScreen
      .getByTestId(selectors.transaction.feeSpeedSelectDropdown)
      .getByTestId(selectors.transaction.feeSpeedCustom)
  }

  /** Opens the sheet for a custom fee and returns the sheet, its max fee field and its Save button. */
  async openCustomFeeSheet(signScreen: Page) {
    await signScreen.getByTestId(selectors.transaction.advancedOptionsButton).click()
    const sheet = signScreen.getByTestId(selectors.bottomSheet)

    return {
      sheet,
      // The fields have no test ID, and the max fee is the first one
      maxFeeField: sheet.getByPlaceholder(CUSTOM_FEE_PLACEHOLDER, { exact: true }).first(),
      saveButton: signScreen.getByTestId(selectors.transaction.saveCustomGasButton)
    }
  }

  /** Signs the transaction on a sign screen with a mocked broadcast, and closes the window. */
  async signAndClose(signScreen: Page) {
    await this.signTransaction({
      signPage: signScreen,
      signButton: this.transactionClickButton(signScreen),
      successLocator: signScreen.getByTestId(selectors.transaction.explorer.txnSignedStep)
    })
    await signScreen.close()
  }

  /** Opens the approval editor of this call card and saves the new amount. */
  async editApprovalAmount(requestWindow: Page, callCard: Locator, amount: string) {
    const amountInput = requestWindow.getByTestId(selectors.editApprovalAmountInput)
    const saveButton = requestWindow.getByTestId(selectors.editApprovalSaveButton)

    await callCard.getByTestId(selectors.editApprovalButton).click()
    // The field shows 0 until the token loads, and then the current amount replaces what was typed
    await expect(amountInput, 'The editor should load the current amount').not.toHaveValue('0')
    await amountInput.fill(amount)
    await saveButton.click()
    await expect(saveButton).toBeHidden()
  }

  /**
   * Rejects the request on screen, picking "only this one" when the wallet offers more options.
   * Uses the reject button of the standard footer unless the screen has its own.
   */
  async rejectRequest(
    requestWindow: Page,
    rejectButtonTestID: string = selectors.actionRequestRejectButton
  ) {
    const rejectCurrentOption = requestWindow.getByTestId(selectors.rejectRequestOptionCurrent)
    // Listened for before the click, as the window can close before the click call returns
    const closePromise = requestWindow.waitForEvent('close', {
      timeout: REQUEST_WINDOW_CLOSE_TIMEOUT
    })

    await clickButtonThatClosesWindow(requestWindow.getByTestId(rejectButtonTestID))
    await Promise.race([
      closePromise,
      // Without a choice of what to reject, the window closes at once and this option never shows
      rejectCurrentOption.click({ timeout: REQUEST_WINDOW_CLOSE_TIMEOUT }).catch((error) => {
        if (!requestWindow.isClosed()) throw error
      })
    ])

    await closePromise
  }
}
