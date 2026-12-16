import selectors from 'constants/selectors'

import { Page } from '@playwright/test'

import { clickButtonThatClosesWindow, REQUEST_WINDOW_CLOSE_TIMEOUT } from '../utils/requestWindow'
import { BasePage } from './basePage'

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
