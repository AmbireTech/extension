import { Locator } from '@playwright/test'

import { HOLD_TO_SIGN_DURATION_MS, longPressButton } from '../pages/basePage'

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

/**
 * Holds a hold-to-proceed button that closes its own window when the hold ends, and waits until
 * that window is closed. A click on such a button does nothing, so a click would never close it.
 */
export const holdAndWaitForWindowClose = async (
  button: Locator,
  timeout = REQUEST_WINDOW_CLOSE_TIMEOUT
) => {
  const window = button.page()
  // Listened for before the hold, as the window can close before the mouse is released
  const closePromise = window.waitForEvent('close', { timeout })

  await Promise.all([
    closePromise,
    longPressButton(button, HOLD_TO_SIGN_DURATION_MS).catch((error) => {
      if (!window.isClosed()) throw error
    })
  ])
}
