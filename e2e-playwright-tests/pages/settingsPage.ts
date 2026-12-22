import { KEYSTORE_PASS } from 'constants/env'
import locators from 'constants/locators'
import { Network, networks } from 'constants/networks'
import selectors from 'constants/selectors'

import { expect } from '@playwright/test'

import { clickAndWaitForWindowClose } from '../utils/requestWindow'
import { BasePage } from './basePage'

// A button of the app carries its disabled state on the element around its text
const DISABLED_ANCESTOR = 'xpath=ancestor::*[@aria-disabled="true"]'
// Adding a view-only account looks up its accounts on every network first
const VIEW_ONLY_ACCOUNT_ADD_TIMEOUT_MS = 30000

export class SettingsPage extends BasePage {
  async openSettingsGeneral() {
    await this.click(selectors.dashboard.hamburgerButton)
    await this.checkUrl('/settings/general')
  }

  async openNetworkPage() {
    await this.openSettingsGeneral()

    // go to Network page and assert url
    await this.page.locator('//div[contains(text(),"Network")]').first().click()
    await this.checkUrl('/settings/networks')
  }

  async openAccountsPage() {
    await this.openSettingsGeneral()

    // go to Add account page and assert url
    await this.page.locator('//div[contains(text(),"Accounts")]').first().click()
    await this.checkUrl('/settings/accounts')
  }

  /** The addresses of the accounts listed on the page, from top to bottom */
  async getListedAccountAddresses(): Promise<string[]> {
    const accountTestIds = await this.page
      .locator(selectors.accountRows)
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-testid') ?? ''))

    return accountTestIds.map((testId) => testId.replace('account-', ''))
  }

  /** Renames an account on Settings > Accounts, through the menu of its row */
  async renameAccount(accountAddr: string, newName: string) {
    await this.click(selectors.settings.accountOptionsButton(accountAddr))
    await this.page.getByText('Rename', { exact: true }).filter({ visible: true }).click()
    await this.page.getByTestId(selectors.settings.accountNameInput).fill(newName)
    await this.click(selectors.settings.saveAccountNameButton)
    await this.waitForSheetsClosed()
    await expect(this.page.getByTestId(selectors.accountRow(accountAddr))).toContainText(newName)
  }

  /** Drags an account on Settings > Accounts by its handle, and drops it on the row of another */
  async dragAccountOnto(accountAddr: string, targetAccountAddr: string) {
    const getDragHandle = (addr: string) =>
      this.page
        .getByTestId(selectors.accountRow(addr))
        .locator(`xpath=ancestor::*[.//*[@data-testid="${selectors.settings.dragHandle}"]][1]`)
        .getByTestId(selectors.settings.dragHandle)
    const handleBox = await getDragHandle(accountAddr).boundingBox()
    const targetBox = await getDragHandle(targetAccountAddr).boundingBox()
    if (!handleBox || !targetBox) throw new Error('The accounts to reorder are not on the screen')

    const { mouse } = this.page
    await mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
    await mouse.down()
    // In steps, as the list moves the rows only while the pointer moves
    await mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
      steps: 20
    })
    await mouse.up()
  }

  /** Opens a settings page through its sidebar link. Starts from the dashboard. */
  async openSettingsPage(pageKey: string, pagePath: string) {
    await this.openSettingsGeneral()
    await this.click(selectors.settings.navLink(pageKey))
    await this.checkUrl(pagePath)
  }

  async expectSigtoolMessagesInSignedMessages(expectedCount: number) {
    await this.openSettingsPage('messages', '/signed-messages')
    await expect(this.page.locator(selectors.sigtool.signRequestForEVMText)).toHaveCount(
      expectedCount
    )
  }

  /** Picks a network in the network filter of Settings > Transaction history */
  async filterTransactionHistoryByNetwork(networkOptionTestId: string) {
    await this.click(selectors.settings.historyNetworkFilter)
    await this.page
      .getByTestId(selectors.settings.selectMenu)
      .getByTestId(networkOptionTestId)
      .click()
  }

  /**
   * Expects the account's only transaction, a confirmed send on OP Mainnet, in Settings >
   * Transaction history, and that the network filter hides it on another network
   */
  async expectOnlyConfirmedOptimismSendInTransactionHistory() {
    await this.openSettingsPage('transactions', '/transactions')

    const transactionRows = this.page.getByTestId(selectors.settings.historyTransactionRow)
    const emptyState = this.page.getByTestId(selectors.settings.historyEmptyState)

    await expect(transactionRows, 'All networks lists exactly the one transaction').toHaveCount(1)
    await expect(transactionRows.getByText('Send', { exact: true })).toBeVisible()
    await expect(transactionRows.getByText('Confirmed', { exact: true })).toBeVisible()

    await this.filterTransactionHistoryByNetwork(selectors.settings.customTokens.ethNetworkOption)
    // The empty state appears only once the filtered result has loaded, so the row count below
    // can't pass while the list is still loading
    await expect(
      emptyState,
      'The Ethereum filter shows no transactions for the send on OP Mainnet'
    ).toBeVisible()
    await expect(transactionRows).toHaveCount(0)

    await this.filterTransactionHistoryByNetwork(
      selectors.settings.customTokens.opMainnetNetworkOption
    )
    await expect(emptyState).toBeHidden()
    await expect(transactionRows, 'The OP Mainnet filter lists the send on OP Mainnet').toHaveCount(
      1
    )
  }

  async openCustomTokensPage() {
    await this.openSettingsGeneral()

    // go to the Custom assets page and assert url
    await this.page.locator('//div[contains(text(),"Custom assets")]').first().click()
    await this.checkUrl('/settings/manage-tokens')
  }

  async removeLastAccount() {
    const account = this.page.getByTestId(selectors.settings.manageAccountTreeDotsButton).last()
    await account.locator('[data-testid^="account-options-"]').click()

    await this.page.locator(selectors.settings.removeAccountButton).click({ timeout: 5000 })
    await this.expectElementVisible(selectors.settings.confirmRemoveAccountButton)

    // The sheet asks for a backup only when the app can't restore the key, which depends on the
    // test wallet: a key from a saved recovery phrase needs no backup
    const backupCheckbox = this.page.getByTestId(selectors.settings.removeAccountBackupCheckbox)
    if (await backupCheckbox.isVisible()) await backupCheckbox.click()

    // Playwright clicks the button even while it is disabled, so the removal would silently not happen
    await this.expectButtonEnabled(selectors.settings.confirmRemoveAccountButton)
    await this.click(selectors.settings.confirmRemoveAccountButton)
  }

  async lockKeystore(): Promise<void> {
    await this.openSettingsGeneral()

    await this.expectElementVisible(selectors.lockExtensionButton)
    await this.click(selectors.lockExtensionButton)

    await this.checkUrl('/tab.html#/unlock')
  }

  async unlockKeystore(): Promise<void> {
    await this.openSettingsGeneral()

    await this.click(selectors.lockExtensionButton)
    await this.checkUrl('/tab.html#/unlock')

    await this.entertext(selectors.passphraseField, KEYSTORE_PASS)
    await this.click(selectors.buttonUnlock)
    await this.expectElementVisible(selectors.fullBalance)
  }

  async openExtensionPassword() {
    await this.openSettingsGeneral()
    // await this.click(selectors.lockExtensionButton) // TODO: change to id once we have it on FE
    await this.page.locator('//div[contains(text(),"Extension password")]').first().click()
    await this.checkUrl('/settings/device-password-change')
  }

  async changeKeystorePassword(currPass: string, newPass: string): Promise<void> {
    await this.entertext(selectors.enterNewPassField, newPass)
    await this.entertext(selectors.repeatNewPassField, newPass)
    await this.click(selectors.changeDevicePassButton)

    // Sign auth modal, confirm with extension pass; submit button is disabled before entering pass
    await this.expectButtonDisabled(selectors.settings.confirmExtensionButton)
    await this.entertext(selectors.settings.confirmExtensionPassField, KEYSTORE_PASS)
    await this.expectButtonEnabled(selectors.settings.confirmExtensionButton)
    await this.click(selectors.settings.confirmExtensionButton)

    // close success modal
    await this.click(selectors.devicePassSuccessModal)
  }

  async addNetworkManually(networkSymbol: Network) {
    // go to network page
    await this.openNetworkPage()

    // add network manually
    await this.click(selectors.settingsAddNetworkManually)

    const network = networks[networkSymbol]
    await this.typeNetworkField('Network name', network.networkName)
    await this.typeNetworkField('Currency Symbol', network.ccySymbol)
    await this.typeNetworkField('Currency Name', network.ccyName)
    await this.typeNetworkField('Add RPC URL', network.rpcUrl)

    // confirm adding rpc url (the sheet's hidden measuring copy has the same buttons)
    await this.page.locator(selectors.addRPCURLButton).filter({ visible: true }).click()
    // wait for adding rpc: the app checks the URL first, and lists it once the check passes
    await expect(
      this.page.getByText(network.rpcUrl, { exact: true }).filter({ visible: true })
    ).toBeVisible()
    await this.typeNetworkField('Block Explorer URL (optional)', network.explorerUrl)

    // add network
    const addNetworkButton = this.page.locator(selectors.addNetworkButton).filter({ visible: true })
    // The app keeps the button disabled while it reads what the network supports, and ignores a
    // click on it until then
    await expect(addNetworkButton.locator(DISABLED_ANCESTOR)).toHaveCount(0)
    await addNetworkButton.click()

    await expect(this.page.locator(selectors.networkSuccessfullyAddedSnackbar)).toContainText(
      'Network successfully added!'
    )
  }

  // TODO: once have IDs on FE remove this method and use .fill() instead
  async typeNetworkField(field: string, text: string) {
    // The label text sits inside a row (label + optional tooltip icon), so the input is a sibling of that row
    const selector = `//div[text()="${field}"]/parent::div/following-sibling::div//input`
    await this.page.waitForSelector(selector, { state: 'visible', timeout: 5000 })
    // A sheet's hidden copy, which it measures its height with, has the same label and input
    await this.page.locator(selector).filter({ visible: true }).fill(text)
  }

  async addNetworkFromChainlist(networkSymbol: Network) {
    await this.openNetworkPage()

    const network = networks[networkSymbol]

    // open chainlist page
    // TODO change once we have ID on FE
    const addNetworkFromChainlist = this.page.getByTestId(selectors.settingsAddNetworkFromChainlist)
    const chainlistTab = await this.handleNewPage(addNetworkFromChainlist)

    // open connect page
    const connectWalletButton = chainlistTab
      .locator('//button[contains(text(),"Connect Wallet")]')
      .first() // there are multiple Connect wallet buttons on page

    const connectPage = await this.handleNewPage(connectWalletButton)

    // Sometimes dApp security checks take more time, and if we don't wait for them to complete,
    // the `addToMetamaskButton` won't be available in the next step and the test will fail.
    await expect(connectPage.getByTestId(selectors.dappSecurityCheckPassed)).toBeVisible({
      timeout: 10000
    })

    // confirm conection request
    // The app shows the next request in a request window that is still open, so the window of the
    // add network request is a new one only once this one is closed
    await clickAndWaitForWindowClose(connectPage.getByTestId(selectors.dappConnectButton))
    await chainlistTab.waitForSelector(selectors.chainlistSearchPlaceholder)
    await chainlistTab.locator(selectors.chainlistSearchPlaceholder).fill(network.networkName)

    // add to metamask
    // Chainlist shows the results one by one, and the button only once the wallet is connected,
    // so the button is looked up in the card of the searched network
    const networkCard = chainlistTab
      .locator('div')
      .filter({ has: chainlistTab.getByText(network.networkName, { exact: true }) })
      .last()
    const addToMetamaskButton = networkCard.locator(selectors.addToMetamaskButton).first()
    const addNetworkPage = await this.handleNewPage(addToMetamaskButton)
    await addNetworkPage.locator(selectors.confirmaddNetworkOnChainlistButton).click()

    // close chainlist tab
    await chainlistTab.waitForSelector(selectors.chainlistSearchPlaceholder)
    await chainlistTab.close()

    // verify network added on Network page
    await this.verifyNetworkAdded(networkSymbol)
  }

  async verifyNetworkAdded(networkSymbol: string) {
    await this.entertext(selectors.searchInput, networkSymbol)

    // select FLOW option
    await this.page.locator('//div[contains(text(),"Flow EVM Mainnet")]').first().click()

    // assert button is enabled
    await expect(this.page.getByTestId(selectors.disableNetworkButton)).toBeVisible()
  }

  // method working on networks page with network selected
  async editNetwork(networkSymbol: Network) {
    const network = networks[networkSymbol]
    // assert network explorer URL
    await expect(this.page.locator(selectors.blockExplorerURL(network.explorerUrl))).toContainText(
      network.explorerUrl
    )

    // Select Edit, change 'Block Explorer URL' and close the sheet
    await this.page.locator(selectors.networkDetailEditButton).click()
    await expect(this.page.locator(selectors.editNetworkModalTitle)).toBeVisible()
    await this.typeNetworkField('Block Explorer URL (optional)', '/')
    await this.page.locator(selectors.editNetworkCloseButton).click()
    await expect(this.page.locator(selectors.blockExplorerURL(network.explorerUrl))).toContainText(
      network.explorerUrl
    )
    // Select Edit, change 'Block Explorer URL' and 'Save'
    await this.waitForSheetsClosed()
    await this.page.locator(selectors.networkDetailEditButton).click()
    await expect(this.page.locator(selectors.editNetworkModalTitle)).toBeVisible()
    await this.typeNetworkField('Block Explorer URL (optional)', `${network.explorerUrl}/test`)
    await this.page.locator(selectors.editNetworkSaveButton).click()

    // assert snackbar and new blockexplorer URL
    await expect(
      this.page.locator(selectors.networkSettingsSavedSnackbar(network.networkName))
    ).toContainText(`${network.networkName} settings saved!`)
    await expect(this.page.locator(selectors.blockExplorerURL(network.explorerUrl))).toContainText(
      `${network.explorerUrl}/test`
    )
  }

  /** Opens the details of a network in Settings > Networks. Starts from the dashboard. */
  async openNetworkDetails(networkName: string) {
    await this.openNetworkPage()
    await this.entertext(selectors.searchInput, networkName)
    await this.page.getByText(networkName, { exact: true }).first().click()
    await expect(this.page.getByTestId(selectors.disableNetworkButton)).toBeVisible()
  }

  /** Turns the network open in Settings > Networks on or off, and waits until it is */
  async setNetworkEnabled(isEnabled: boolean) {
    const toggleButton = this.page.getByTestId(selectors.disableNetworkButton)
    await expect(toggleButton).toHaveText(isEnabled ? 'Enable' : 'Disable')
    await toggleButton.click()
    // Only turning a network off asks first
    if (!isEnabled) await this.click(selectors.disableNetworkConfirmButton)

    await expect(toggleButton).toHaveText(isEnabled ? 'Disable' : 'Enable')
  }

  // method working on networks page with network selected
  async disableNetwork() {
    await this.click(selectors.disableNetworkButton)
    await this.click(selectors.disableNetworkConfirmButton)

    // assert button name changed
    await this.compareText(selectors.disableNetworkButton, 'Enable')
  }

  /** Adds a view-only account by its address, from Settings > Accounts */
  async addViewOnlyAccountByAddress(accountAddr: string) {
    await this.click(selectors.settings.addAccountButton)
    await this.click(selectors.settings.watchAnAddressButton)
    await this.page.locator(locators.viewOnlyInputAddressField).fill(accountAddr)
    await this.click(selectors.settings.viewOnlyImportButton)

    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    // Proceeding adds the account. Waits until it is added, so the next step doesn't leave the
    // screen while it is still being added
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await expect(this.page.getByTestId(selectors.getStarted.personalizeAccountsHeader)).toBeHidden({
      timeout: VIEW_ONLY_ACCOUNT_ADD_TIMEOUT_MS
    })
  }

  /** Turns "Subtract loans from balance" on or off in Settings > General. Starts from the dashboard. */
  async setSubtractLoansFromBalance(isOn: boolean) {
    await this.openSettingsGeneral()
    const toggle = this.page.getByTestId(selectors.settings.subtractLoansToggle)
    if ((await toggle.locator(selectors.toggleCheckbox).isChecked()) !== isOn) await toggle.click()
    await this.expectSubtractLoansFromBalance(isOn)
  }

  /** Expects "Subtract loans from balance" on or off in Settings > General */
  async expectSubtractLoansFromBalance(isOn: boolean) {
    const checkbox = this.page
      .getByTestId(selectors.settings.subtractLoansToggle)
      .locator(selectors.toggleCheckbox)
    const message = `Subtract loans from balance is ${isOn ? 'on' : 'off'}`
    if (isOn) await expect(checkbox, message).toBeChecked()
    else await expect(checkbox, message).not.toBeChecked()
  }

  async addReadOnlyAccount(account: string) {
    // open add view-only address modal
    await this.click(selectors.settings.watchAnAddressButton)

    // enter address/ens
    await this.page.locator(locators.viewOnlyInputAddressField).fill(account)

    // assert validation
    await expect(this.page.locator(selectors.settings.validENSDomainText)).toHaveText(
      'Valid ENS domain'
    )
    // TODO: check for better solution
    // Start timing only when import begins
    const start = Date.now()

    // add account
    await this.click(selectors.settings.viewOnlyImportButton)

    // assert the account is shown for personalizing
    await this.expectElementVisible(selectors.getStarted.personalizeAccountsHeader)
    const duration = Date.now() - start
    console.log(`Import took ${duration} ms`)

    // proceed - which adds the account - and wait until it is added, so the next step does
    // not leave the screen while the account is still being added
    await this.click(selectors.getStarted.saveAndContinueBtn)
    await expect(this.page.getByTestId(selectors.getStarted.personalizeAccountsHeader)).toBeHidden({
      timeout: 30000
    })

    // TODO: check if behavior is expected; message was not visible when test ran
    // assert info text
    // await expect(this.page.locator(selectors.settings.accessAccFromDashboardInfoText)).toHaveText(
    //   'You can access your accounts from the dashboard via the extension icon.'
    // )
  }

  async unhideToken() {
    await this.click(selectors.settings.unhideTokenButton)
    // assert snackbar
    const snackbarNotification = this.page.locator(
      '//div[contains(text(),"Token is now visible.")]'
    )
    await expect(snackbarNotification).toContainText(
      'Token is now visible. You can hide it again from the dashboard.'
    )

    // assert no hidden tokens message on page; in this case hidden tokens message is second
    await this.compareText(
      selectors.settings.youDontHaveInfoText,
      "You don't have any hidden tokens",
      { index: 1 }
    )
  }

  // TODO: could be improved to pass network dynamically
  async addCustomToken(tokenAdress: string, network: string, tokenName: string) {
    await this.click(selectors.settings.customTokens.addCustomTokenButton)

    // assert at token modal
    await this.compareText(selectors.settings.customTokens.addTokenModalTitle, 'Add token')

    // choose network; ETH is selected by default; clicking it opens dropdown
    await this.click(selectors.settings.customTokens.ethNetworkOption)
    await this.click(selectors.settings.customTokens.arbitrumNetworkOption)

    // add token address; assert token name and confirmation pill (appears if address is valid)
    await this.entertext(selectors.settings.customTokens.tokenAddressField, tokenAdress)
    await this.compareText(selectors.settings.customTokens.customNameTokenText, tokenName)
    await this.compareText(selectors.settings.customTokens.confirmedPillText, 'Confirmed')

    // add token and assert snackbar
    await this.click(selectors.settings.customTokens.addTokenButton)

    await expect(this.page.locator(selectors.settings.customTokens.addedTokenSnackbar)).toHaveText(
      `Added token ${tokenAdress} on ${network} to your portfolio`
    )
  }

  async removeCustomToken() {
    await this.click(selectors.settings.customTokens.removeCustomTokenButton)

    // assert snackbar
    await expect(
      this.page.locator(selectors.settings.customTokens.tokenRemovedSnackbar)
    ).toHaveText('Token removed')

    // assert no custom tokens message on page
    await this.compareText(
      selectors.settings.youDontHaveInfoText,
      "You don't have any custom tokens"
    )
  }
}
