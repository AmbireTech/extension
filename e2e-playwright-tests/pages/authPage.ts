import { KEYSTORE_PASS, PRIVATE_KEY } from 'constants/env'
import locators from 'constants/locators'
import selectors from 'constants/selectors'
import BootstrapContext from 'interfaces/bootstrapContext'

import { expect } from '@playwright/test'

import mainConstants from '../constants/mainConstants'
import { BasePage } from './basePage'

// Every account row on the account picker, basic and smart
const ACCOUNT_PICKER_ROW = 'div[data-testid^="add-account-"]'
const SMART_ACCOUNTS_LOADING_TEXT = 'Loading smart accounts'
const LINKED_ACCOUNTS_LOADING_TEXT = 'Looking for linked'
// The selection checkbox of an account row. The row's center can hold the copy button of the address
const ACCOUNT_PICKER_ROW_CHECKBOX = '[data-testid^="account-picker-checkbox-"]'

export class AuthPage extends BasePage {
  extensionURL: string

  constructor(opts: BootstrapContext) {
    super(opts)
    this.extensionURL = opts.extensionURL
  }

  async goToDashboard() {
    await this.page.goto(`${this.extensionURL}${mainConstants.urls.dashboard}`)
  }

  async setExtensionPassword(): Promise<void> {
    await this.entertext(selectors.getStarted.enterPassField, KEYSTORE_PASS)
    await this.entertext(selectors.getStarted.repeatPassField, KEYSTORE_PASS)
    await this.click(selectors.getStarted.createKeystorePassBtn)
  }

  async decryptBackup(): Promise<void> {
    await this.page.getByTestId(selectors.passphraseField).fill(KEYSTORE_PASS)
    await this.page.getByTestId(selectors.submitButton).click()
  }

  /**
   * Shows the import methods hidden under "More" and waits until they have finished sliding
   * open. A click on a row while the list still grows can land on another row and do nothing.
   */
  async showMoreImportMethods(): Promise<void> {
    await this.click(selectors.getStarted.showMoreBtn)
    await expect(this.page.getByTestId(selectors.getStarted.moreImportMethods)).toHaveCSS(
      'opacity',
      '1'
    )
  }

  // TODO: add more assertions
  async importViewOnlyAccount(account: string): Promise<void> {
    await this.click(selectors.getStarted.importExistingAccBtn)
    await this.showMoreImportMethods()
    await this.click(selectors.getStarted.importMethodWatchAddress)
    await this.page.locator(locators.viewOnlyInputAddressField).fill(account)
    await this.click(selectors.getStarted.viewOnlyBtnImport)
    await this.setExtensionPassword()
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
    // assertion on Dashboard after login
  }

  // TODO: imporove method assertions
  async createNewAccount(): Promise<void> {
    await this.click(selectors.getStarted.createNewAccountButton)
    await this.setExtensionPassword()
    // assertion on Dashboard after login
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    await this.compareText(
      selectors.getStarted.addMoreAccountsButton,
      'Add more from this recovery phrase'
    )
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }

  // TODO: imporove method assertions
  async importExistingAccount(privateKeys: string[] = [PRIVATE_KEY]): Promise<void> {
    await this.click(selectors.getStarted.importExistingAccBtn)
    await this.click(selectors.getStarted.importMethodPrivateBtn)
    for (const [index, privateKey] of privateKeys.entries()) {
      if (index > 0) await this.click(selectors.getStarted.addOneMorePrivateKey)
      const fieldSelector =
        index === 0
          ? selectors.getStarted.enterPrivateKeyField
          : `${selectors.getStarted.enterPrivateKeyField}-${index}`
      await this.entertext(fieldSelector, privateKey)
    }
    await this.click(selectors.getStarted.warningCheckbox)
    await this.click(selectors.getStarted.importBtn)
    await this.setExtensionPassword()
    // every private key is imported as its own account
    await expect(this.page.getByTestId(selectors.personalizeAccount)).toHaveCount(
      privateKeys.length,
      { timeout: 30000 }
    )
    // assertion on Dashboard after login
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }

  // TODO: improve method assertions
  async importExistingAccountByRecoveryPhrase(seed: string, passphrase?: string): Promise<void> {
    await this.click(selectors.getStarted.importExistingAccBtn)
    await this.click(selectors.getStarted.importMethodRecoveryPhrase)
    await this.entertext(selectors.getStarted.enterSeedPhraseField, seed)
    if (passphrase) {
      await this.click(selectors.getStarted.advancedPassPhraseSwitch)
      await this.entertext(selectors.getStarted.recoveryPhrasePassphraseField, passphrase)
      // Off by default, so the passphrase can be checked after the import
      await this.click(selectors.getStarted.savePassphraseSwitch)
    }
    // import
    await this.click(selectors.getStarted.importBtn)
    // set pass and name
    await this.setExtensionPassword()
    await this.personalizeAccountName('Name 1')
    // assertion on Dashboard after login
    await this.compareText(
      selectors.getStarted.addMoreAccountsButton,
      'Add more from this recovery phrase'
    )

    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }

  async personalizeAccountName(name: string): Promise<void> {
    // opens the edit account name modal
    await this.click(selectors.getStarted.editFirstAccNameButton)
    await this.entertext(selectors.getStarted.editAccountNameInputField, name)
    await this.click(selectors.getStarted.saveFirstAccNameButton)
  }

  // TODO: imporove method assertions
  async importCoupleOfViewOnlyAccount(account1: string, account2: string): Promise<void> {
    await this.click(selectors.getStarted.importExistingAccBtn)
    await this.showMoreImportMethods()
    await this.click(selectors.getStarted.importMethodWatchAddress)
    // add address 1
    await this.page.locator(locators.viewOnlyInputAddressField).fill(account1)
    // add address 2
    await this.click(selectors.getStarted.addOneMoreAddress)
    await this.page.locator(locators.viewOnlySecondInputAddressField).fill(account2)
    // import
    await this.click(selectors.getStarted.viewOnlyBtnImport)
    // set pass and name
    await this.setExtensionPassword()
    // assertion on Dashboard after login
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    await this.personalizeAccountName('Name 1')
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }

  async createNewHotWalletAndPersonalizeName(): Promise<void> {
    await this.click(selectors.getStarted.createNewAccountButton)
    await this.setExtensionPassword()
    await this.click(selectors.getStarted.addMoreAccountsButton)
    await this.selectAccountOnPicker(locators.smartAccountPicker)
    // await this.click(selectors.getStarted.smartAccountPicker, 5) // TODO: not working
    await this.click(selectors.getStarted.importAccountButton)
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    await this.personalizeAccountName('Name 1')
    await this.isVisible(selectors.getStarted.addMoreAccountsButton)
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }

  /** Waits until the account picker shows the accounts of its page and has stopped looking for smart and linked ones. */
  async waitForAccountPickerAccounts(): Promise<void> {
    await expect(this.page.locator(ACCOUNT_PICKER_ROW).first()).toBeVisible()
    await expect(this.page.getByText(SMART_ACCOUNTS_LOADING_TEXT)).toBeHidden()
    await expect(this.page.getByText(LINKED_ACCOUNTS_LOADING_TEXT)).toBeHidden()
  }

  /** Selects the account of the given account picker row with its checkbox. */
  async selectAccountOnPicker(rowLocator: string): Promise<void> {
    await this.page.locator(rowLocator).locator(ACCOUNT_PICKER_ROW_CHECKBOX).click()
  }

  async selectHDPath(path: string): Promise<void> {
    // A path change while the first page is still derived would race with that derivation
    await this.waitForAccountPickerAccounts()
    await this.expectButtonEnabled(selectors.getStarted.changeHDPathButton)
    await this.click(selectors.getStarted.changeHDPathButton)
    await this.isVisible(path)
    await this.click(path)
    await this.click(selectors.getStarted.hdPathConfirmButton)
    // The accounts on the new path are derived after the confirm - a click right away lands on
    // the previous path's list and is ignored, leaving nothing selected. The confirm sends the
    // path before the sheet starts to close, so once the sheet is gone the old list is too
    await expect(this.page.getByTestId(selectors.bottomSheet)).toHaveCount(0)
    await this.waitForAccountPickerAccounts()
  }

  async createAccountAndImportFromDifferentHDPath(): Promise<void> {
    await this.click(selectors.getStarted.createNewAccountButton)
    await this.setExtensionPassword()
    await this.expectElementVisible(selectors.getStarted.addMoreAccountsButton)
    await this.expectButtonEnabled(selectors.getStarted.addMoreAccountsButton)
    await this.click(selectors.getStarted.addMoreAccountsButton)
    await this.selectHDPath(selectors.getStarted.hdPathLegerLive)
    await this.selectAccountOnPicker(locators.smartAccountPicker)
    // await this.click(selectors.getStarted.smartAccountPicker, 5) // TODO: not working
    await this.click(selectors.getStarted.importAccountButton)
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    // add another acc - the one prepared above stays selected, so a click on it would deselect it.
    // The page lists a single smart account (the prepared one), so a basic one is added instead
    await this.expectButtonEnabled(selectors.getStarted.addMoreAccountsButton)
    await this.click(selectors.getStarted.addMoreAccountsButton)
    await this.selectHDPath(selectors.getStarted.hdPathLegerLive)
    await this.selectAccountOnPicker(locators.secondBasicAccountPicker)
    // await this.click(selectors.getStarted.smartAccountPicker, 5) // TODO: not working
    await this.click(selectors.getStarted.importAccountButton)
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    await this.isVisible(selectors.getStarted.addMoreAccountsButton)
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }

  // TODO: imporove method assertions
  async importAccountFromJSONFile(): Promise<void> {
    const saAccounts = JSON.parse(process.env.SA_ACCOUNT_JSON || '{}')
    const jsonBuffer = Buffer.from(JSON.stringify(saAccounts))

    await this.click(selectors.getStarted.importExistingAccBtn)
    await this.showMoreImportMethods()
    await this.click(selectors.getStarted.importMethodJSON)
    const fileInput = this.page.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: 'sa.json',
      mimeType: 'application/json',
      buffer: jsonBuffer
    })
    await this.decryptBackup()
    await this.setExtensionPassword()
    // assertion on Dashboard after login
    await this.expectButtonEnabled(selectors.getStarted.saveAndContinueBtn)
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await this.compareText(
      selectors.getStarted.confirmationMessageAmbireWallet,
      'Ambire Wallet is ready to use'
    )
    await this.click(selectors.getStarted.openDashboardButton)
  }
}
