import { KEYSTORE_PASS } from 'constants/env'
import selectors from 'constants/selectors'
import BootstrapContext from 'interfaces/bootstrapContext'

import { expect } from '@playwright/test'

import { BasePage } from './basePage'

const PRESENCE_TIMEOUT = 4000

export class AccountKeysPage extends BasePage {
  private extensionURL?: string

  constructor(opts: BootstrapContext) {
    super(opts)
    this.extensionURL = opts.extensionURL
  }

  async open(): Promise<void> {
    // open() is re-callable across keys. A previous export leaves us deep inside the settings
    // stack where the dashboard hamburger no longer exists, so always return to the dashboard
    // first (the keystore stays unlocked in the background across the reload).
    await this.navigateToURL(`${this.extensionURL}/tab.html#/dashboard`)
    await this.click(selectors.dashboard.hamburgerButton)
    await this.checkUrl('/settings/general')
    await this.click(selectors.settings.navAccounts)
    await this.checkUrl('/settings/accounts')
  }

  // Closes the topmost visible sheet: the ‹ back of a nested one closes only it, while a sheet
  // opened on its own has just the X. Waits until one sheet fewer is open
  private async closeTopSheet(): Promise<void> {
    const closeButtons = this.page.getByTestId(selectors.sheetCloseButton).filter({ visible: true })
    const backButtons = this.page.getByTestId(selectors.sheetBackButton).filter({ visible: true })
    const openSheetCount = await closeButtons.count()
    const button = (await backButtons.count()) ? backButtons.last() : closeButtons.last()
    await button.click()
    await expect(closeButtons).toHaveCount(openSheetCount - 1)
  }

  private async findAndOpenAccountKeys(keyAddr: string, accountAddr: string): Promise<void> {
    // Filter the (potentially long) account list down to the owning account so we scan a
    // single row instead of every account. The options (kebab) button is keyed by the
    // account address, so we target the exact one directly instead of guessing based on
    // DOM position/structure.
    await this.entertext(selectors.searchInput, accountAddr)

    // The search is debounced, and once it applies the list is swapped for a non-draggable one,
    // which remounts the rows and closes an options menu opened before that. A profile can hold
    // just this one account, so a single row doesn't prove the search has applied, but rows
    // without a drag handle do.
    const accountRows = this.page.getByTestId('account')
    await expect(accountRows).toHaveCount(1, { timeout: PRESENCE_TIMEOUT })
    await expect(this.page.locator('[aria-roledescription="sortable"]')).toHaveCount(0, {
      timeout: PRESENCE_TIMEOUT
    })

    const optionsBtn = this.page.getByTestId(selectors.settings.accountOptionsButton(accountAddr))
    await optionsBtn.waitFor({ state: 'visible', timeout: PRESENCE_TIMEOUT })
    await optionsBtn.click()

    const manageKeys = this.page.getByText('Manage keys').first()
    await manageKeys.waitFor({ state: 'visible', timeout: PRESENCE_TIMEOUT })
    await manageKeys.click()

    // Only locate the key's options (⋮) button here — the caller decides which key type's
    // menu to open, since one address can be imported as several key types.
    const keyOptionsBtn = this.page.locator(`[data-testid^="key-options-${keyAddr}-"]`).first()
    await keyOptionsBtn.waitFor({ state: 'visible', timeout: PRESENCE_TIMEOUT })
  }

  async exportPrivateKey({
    keyAddr,
    accountAddr,
    confirmModal = true
  }: {
    keyAddr: string
    accountAddr: string
    confirmModal?: boolean
  }): Promise<string> {
    await this.open()
    await this.findAndOpenAccountKeys(keyAddr, accountAddr)

    const keyOptionsBtn = this.page.getByTestId(
      selectors.keystoreMigration.keyOptionsButton(keyAddr, 'internal')
    )
    await keyOptionsBtn.scrollIntoViewIfNeeded()
    await keyOptionsBtn.click()
    await this.page.getByText('Export key', { exact: true }).click()

    const revealBtn = this.page.getByTestId(selectors.keystoreMigration.revealPrivateKeyButton)
    await revealBtn.waitFor({ state: 'visible', timeout: PRESENCE_TIMEOUT })
    await revealBtn.click()

    // some flows do not require password confimation
    if (confirmModal) {
      const passInput = this.page.getByTestId(selectors.passphraseField)
      await passInput.waitFor({ state: 'visible', timeout: PRESENCE_TIMEOUT })
      await passInput.fill(KEYSTORE_PASS)
      await this.click(selectors.submitButton)
    }

    const keyEl = this.page.getByTestId(selectors.keystoreMigration.privateKeyValue)
    const keyBlurContainer = this.page.getByTestId(
      selectors.keystoreMigration.privateKeyBlurContainer
    )
    await expect(keyEl).not.toBeEmpty({ timeout: 15000 })
    const copyBtn = this.page.getByTestId(selectors.keystoreMigration.copyPrivateKeyButton)
    await expect(copyBtn).toBeVisible()
    await expect(revealBtn).toHaveText('Show key')
    await expect(keyBlurContainer).toHaveCSS('filter', 'blur(3px)')

    await this.context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await this.page.evaluate(() => navigator.clipboard.writeText('clipboard-test-sentinel'))
    let copiedPrivateKeyMatches = false
    try {
      await copyBtn.click()
      await expect(this.page.getByText('Private key copied to clipboard!')).toBeVisible()
      copiedPrivateKeyMatches = await keyEl.evaluate(async (element) => {
        return (await navigator.clipboard.readText()) === element.textContent
      })
    } finally {
      await this.page.evaluate(() => navigator.clipboard.writeText(''))
    }
    expect(copiedPrivateKeyMatches).toBe(true)

    await expect(revealBtn).toHaveText('Show key')
    await expect(keyBlurContainer).toHaveCSS('filter', 'blur(3px)')

    await revealBtn.click()
    await expect(revealBtn).toHaveText('Hide key')

    const privateKey = await keyEl.innerText()

    await revealBtn.click()
    await expect(revealBtn).toHaveText('Reveal key')

    // Close ExportKey then AccountKeys — each call drops visible count by 1
    await this.closeTopSheet()
    await this.closeTopSheet()

    return privateKey
  }

  async assertExportDisabled(keyAddr: string, accountAddr: string): Promise<void> {
    await this.open()
    await this.findAndOpenAccountKeys(keyAddr, accountAddr)

    // HW keys never leave the device, so their options (⋮) menu has no Export at all
    const keyOptionsBtn = this.page
      .locator(`[data-testid^="key-options-${keyAddr}-"]:not([data-testid$="-internal"])`)
      .first()
    await keyOptionsBtn.click()
    await expect(this.page.getByText('Remove key', { exact: true })).toBeVisible({
      timeout: PRESENCE_TIMEOUT
    })
    await expect(this.page.getByText('Export key', { exact: true })).toHaveCount(0)
    // A second press closes the menu
    await keyOptionsBtn.click()

    await this.closeTopSheet()
  }
}
