import mainConstants from 'constants/mainConstants'

import { BrowserContext, errors, expect, Locator, Page } from '@playwright/test'

import { HOLD_TO_SIGN_DURATION_MS, longPressButton } from '../pages/basePage'

/** How long a request window may take to close after the click that closes it */
export const REQUEST_WINDOW_CLOSE_TIMEOUT = 15000
/** How long a request window may take to show its content, as it loads the request and its checks */
export const REQUEST_SCREEN_TIMEOUT = 30000
// Longer than an approval takes to reach the app and close the window after a click
const CLICK_APPROVAL_WINDOW_MS = 1000

/** Every request window that is open now. The wallet should never show more than one. */
export const getOpenRequestWindows = (context: BrowserContext) =>
  context
    .pages()
    .filter((page) => !page.isClosed() && page.url().includes(mainConstants.urls.requestWindow))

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

/** Fails unless the request window shows exactly this text. */
export const expectTextVisible = (requestWindow: Page, text: string) =>
  expect(requestWindow.getByText(text, { exact: true }), `the wallet shows "${text}"`).toBeVisible({
    timeout: REQUEST_SCREEN_TIMEOUT
  })

/** Fails when a plain click on a hold button approves the request. */
export const expectClickDoesNotApprove = async (
  button: Locator,
  isRequestPending: () => Promise<boolean>
) => {
  const requestWindow = button.page()

  await button.click()
  // A click that does nothing changes nothing on screen, so a wrong approval gets a fixed time to
  // close the window
  const isClosedByClick = await requestWindow
    .waitForEvent('close', { timeout: CLICK_APPROVAL_WINDOW_MS })
    .then(
      () => true,
      (error) => {
        if (error instanceof errors.TimeoutError) return false
        throw error
      }
    )

  expect(isClosedByClick, 'a click on the hold button approved the request').toBe(false)
  expect(await isRequestPending(), 'the request after a click on the hold button').toBe(true)
}
