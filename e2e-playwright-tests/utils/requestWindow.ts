import selectors from 'constants/selectors'

import { Locator, Page } from '@playwright/test'

/** How long a request window may take to close after the click that closes it */
export const REQUEST_WINDOW_CLOSE_TIMEOUT = 15000

/**
 * Clicks a button that closes its own window, such as Connect, Sign or Reject in a request
 * window. The window can close before Playwright finishes its own steps after the click, and
 * then the click throws even though it landed. Any other click failure is thrown.
 */
export const clickButtonThatClosesWindow = async (button: Locator) => {
  const window = button.page()

  await button.click().catch((error) => {
    if (!window.isClosed()) throw error
  })
}

/** Clicks a button that closes its own window and waits until that window is closed. */
export const clickAndWaitForWindowClose = async (
  button: Locator,
  timeout = REQUEST_WINDOW_CLOSE_TIMEOUT
) => {
  // Listened for before the click, as the window can close before the click call returns
  const closePromise = button.page().waitForEvent('close', { timeout })

  await Promise.all([closePromise, clickButtonThatClosesWindow(button)])
}

/** Rejects the request on screen, picking "only this one" when the wallet offers more options. */
export const rejectRequest = async (requestWindow: Page, rejectButtonTestID: string) => {
  const rejectCurrentOption = requestWindow.getByTestId(selectors.rejectRequestOptionCurrent)
  // Listened for before the click, as the window can close before the click call returns
  const closePromise = requestWindow.waitForEvent('close', {
    timeout: REQUEST_WINDOW_CLOSE_TIMEOUT
  })

  await clickButtonThatClosesWindow(requestWindow.getByTestId(rejectButtonTestID))
  await Promise.race([
    closePromise,
    // When there are no options the window closes and this click can never land
    rejectCurrentOption.click({ timeout: REQUEST_WINDOW_CLOSE_TIMEOUT }).catch((error) => {
      if (!requestWindow.isClosed()) throw error
    })
  ])

  await closePromise
}
