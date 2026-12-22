import { Page } from '@playwright/test'

export async function typeText(page: Page, selector: string, text: string) {
  // TODO: Migration - Add options for delay, timeout, etc.
  await page.waitForSelector(selector, { state: 'visible', timeout: 5000 })
  const whereToType = await page.$(selector)
  await whereToType.click({ clickCount: 3 })
  await whereToType.press('Backspace')
  await whereToType.type(text, { delay: 65 })
}
