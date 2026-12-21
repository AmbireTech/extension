import { baParams } from 'constants/env'
import selectors from 'constants/selectors'
import Token from 'interfaces/token'
import { SpeculosDevice } from 'libs/speculos-device/device'

import { expect, Page } from '@playwright/test'

import { BroadcastMode } from '../utils/broadcastMock'
import { AMBIRE_RPC_URL, BasePage, longPressButton } from './basePage'

export const DEFAULT_SEND_AMOUNT = '0.001'
const PORTFOLIO_REFRESH_WINDOW_MS = 5000
const FIRST_TIME_RECIPIENT_WARNING = 'First time sending to this address.'
const HOLD_TO_PROCEED_TEXT = 'Hold to proceed'
const HOLD_TO_PROCEED_DURATION_MS = 5000
const CONTACT_FORM_OPEN_ATTEMPT_TIMEOUT_MS = 5000
const CONTACT_FORM_OPEN_TIMEOUT_MS = 30000

export class TransferPage extends BasePage {
  async navigateToTransfer() {
    await this.click(selectors.dashboard.sendButton)
  }

  async openAddressBookPage() {
    await this.click(selectors.dashboard.hamburgerButton)

    // go to Address book page and assert url
    await this.page.locator('//div[contains(text(),"Address Book")]').first().click()
    await this.checkUrl('/settings/address-book')
  }

  async fillAmount(token: Token, amount = DEFAULT_SEND_AMOUNT) {
    const bottomSheet = this.page.getByTestId(selectors.bottomSheet)

    // A sheet keeps its test ID until its close animation ends, and while it is there the
    // script misses the click or the input
    await expect(bottomSheet).toHaveCount(0)
    await this.clickOnMenuToken(token)
    // Amount
    await expect(bottomSheet).toHaveCount(0)
    await this.entertext(selectors.transaction.amountField, amount)
  }

  async fillRecipient(address: string) {
    // clear input if any
    await this.clearFieldInput(selectors.getStarted.addressEnsField)
    await this.entertext(selectors.getStarted.addressEnsField, address)
  }

  /** Checks that an unknown recipient with no earlier send shows the warning and asks for a hold. */
  async expectFirstTimeRecipientHold() {
    await expect(this.page.getByText(FIRST_TIME_RECIPIENT_WARNING)).toBeVisible()
    await expect(this.page.getByTestId(selectors.transaction.proceedBtn)).toHaveText(
      HOLD_TO_PROCEED_TEXT
    )
  }

  /** Checks that a known recipient, such as a contact, needs no hold to proceed. */
  async expectNoRecipientHold() {
    const proceedButton = this.page.getByTestId(selectors.transaction.proceedBtn)

    // A missing button would also pass the text check
    await expect(proceedButton).toBeVisible()
    await expect(proceedButton).not.toHaveText(HOLD_TO_PROCEED_TEXT)
  }

  /**
   * The message the send form shows under the recipient field, such as a warning or an error.
   * Pass `exact: false` to match a message by its start, when the rest names an address or account.
   */
  recipientMessage(text: string, { exact = true }: { exact?: boolean } = {}) {
    return this.page.getByText(text, { exact })
  }

  /** The short form of the address that a name typed in the recipient field resolves to, like `(0xd8dA6...A96045)`. */
  resolvedAddressPreview(address: string) {
    return this.page.getByText(`(${address.slice(0, 7)}...${address.slice(-6)})`, { exact: true })
  }

  /** The "Add to address book" button that the send form shows for an unknown recipient. */
  get addToAddressBookButton() {
    return this.page.getByTestId(selectors.sendFormAddToAddresBook)
  }

  get addToBatchButton() {
    return this.page.getByTestId(selectors.addToBatchButton)
  }

  async fillForm(token: Token, recipientAddress: string, amount?: string) {
    // Choose token
    await this.fillAmount(token, amount)
    // Address
    await this.fillRecipient(recipientAddress)
  }

  /** Leaves the filled form for the sign step, with a hold when the app asks for one. */
  async proceedToSign() {
    await this.expectButtonEnabled(selectors.transaction.proceedBtn)
    await longPressButton(
      this.page.getByTestId(selectors.transaction.proceedBtn),
      HOLD_TO_PROCEED_DURATION_MS
    )
  }

  /** Signs on the sign step with a mocked broadcast, and closes the progress while it is confirming. */
  async signPendingTransfer() {
    await this.signTransaction({
      signPage: this.page,
      signButton: this.page.getByTestId(selectors.signButton),
      successLocator: this.page.getByTestId(selectors.transaction.confirmingYourTransactionText)
    })
    await this.click(selectors.closeProgressModalButton)
  }

  async addToBatch() {
    // The app ignores a press while the form is still on its way to the background, and enables
    // the button only once the background has the whole form
    await this.expectButtonEnabled(selectors.addToBatchButton)
    await this.click(selectors.addToBatchButton)
  }

  async addUnknownRecepientToAddressBook(recepientAddress: string, contactName: string) {
    await this.fillRecipient(recepientAddress)

    // open Add new contact form
    const contactNameField = this.page.getByTestId(selectors.formAddContactNameField)
    const addToAddressBookButton = this.page.getByTestId(selectors.sendFormAddToAddresBook)
    // work around; sometimes the one click does not open the modal
    await expect(async () => {
      if (!(await contactNameField.isVisible())) {
        await addToAddressBookButton.click({ timeout: CONTACT_FORM_OPEN_ATTEMPT_TIMEOUT_MS })
      }
      await expect(contactNameField).toBeVisible({ timeout: CONTACT_FORM_OPEN_ATTEMPT_TIMEOUT_MS })
    }).toPass({ timeout: CONTACT_FORM_OPEN_TIMEOUT_MS })

    // add new contact
    await this.entertext(selectors.formAddContactNameField, contactName)
    await this.click(selectors.formAddToContactsButton)

    // TODO: uncomment when we have test ID
    // assert snackbar notification
    // await expect(this.page.locator(selectors.contactSuccessfullyAddedSnackbar)).toHaveText(
    //   'Contact added to Address Book'
    // )
  }

  async assertAddedContact(contactName: string, contactAddress: string) {
    const addedContact = this.page
      .getByTestId(selectors.contactNameText)
      .filter({ hasText: contactName })
    const addedContactAddress = addedContact.getByTestId(selectors.contactAddressText)

    // The address can be full or shortened depending on the ENS lookup state.
    await expect(addedContact).toContainText(contactName)
    await expect(addedContactAddress).toContainText(contactAddress.slice(0, 7))
    await expect(addedContactAddress).toContainText(contactAddress.slice(-6))
  }

  /** The contact rows the Address Book lists for a search */
  async searchContacts(search: string) {
    await this.page.getByTestId(selectors.searchContactsInput).fill(search)

    return this.page.getByTestId(selectors.contactNameText)
  }

  /** Renames a contact in the Address Book, from its row */
  async renameContact(contactName: string, newContactName: string) {
    const contact = this.page
      .getByTestId(selectors.contactNameText)
      .filter({ hasText: contactName })
    await contact.getByTestId(selectors.editContactNameButton).click()
    // Only the contact being renamed has the field. Not looked up in `contact`, as the name is
    // the field's value now, which a text filter doesn't see
    const nameInput = this.page.getByTestId(selectors.contactNameInput)
    await nameInput.fill(newContactName)
    await nameInput.press('Enter')

    await expect(this.page.getByText('Successfully renamed contact')).toBeVisible()
  }

  /** Deletes a contact from the Address Book, through the menu of its row */
  async deleteContact(contactName: string) {
    const contact = this.page
      .getByTestId(selectors.contactNameText)
      .filter({ hasText: contactName })
    await contact.getByTestId(selectors.contactOptionsButton).click()
    await this.page.getByText('Delete Contact', { exact: true }).filter({ visible: true }).click()
    await this.click(selectors.confirmDeleteContactButton)

    await expect(
      this.page.getByText(`Successfully deleted ${contactName} from your Address Book.`)
    ).toBeVisible()
  }

  // TODO: move to dashboard page once POM is refactored
  async checkSendTransactionOnActivityTab() {
    await this.click(selectors.dashboard.activityTabButton)

    // open transaction modal
    const firstSendTransaction = this.page.locator(selectors.dashboard.transactionSendText).first()
    await firstSendTransaction.click()

    // When tests are ran in isolation, there would be only 1 txn in the activity tab.
    // But when they are ran in a shared state, we check only the latest one txn, i.e. the first one in the list.
    const firstConfirmedPill = this.page
      .locator(selectors.dashboard.confirmedTransactionPill)
      .first()

    await expect(firstSendTransaction).toContainText('Send')
    await expect(firstConfirmedPill).toContainText('Confirmed')

    // TODO: add more assertions
    // assert transaction
    await this.compareText(selectors.dashboard.activityTransactionConfirmed, 'Confirmed')
  }

  /**
   * Goes to the dashboard after transfers were added to the batch and opens the batch's sign
   * screen from the dashboard banner. Returns the window of the sign screen.
   */
  async openBatchSignScreen(): Promise<Page> {
    await this.click(selectors.goDashboardButton)

    const signScreenPromise = this.page.context().waitForEvent('page')
    await this.page.getByTestId(selectors.bannerButtonOpen).first().click()

    return signScreenPromise
  }

  /** Checks that the first call on a sign screen names its recipient `recipientName`. */
  async expectSignScreenRecipientName(signScreen: Page, recipientName: string) {
    await expect(signScreen.getByTestId(selectors.transactionCallDyn(0))).toContainText(
      recipientName
    )
  }

  // changing fee speed and checking fee amount, if above 0.1$ the broadcast is mocked
  async signSlowSpeedTransaction({
    sendToken,
    receiveToken,
    feeToken,
    payWithGasTank = true, // a given fee token is paid from the Gas Tank by default
    feePayerAddress = baParams.envSelectedAccount,
    message,
    ledgerSimulatorControls,
    holdProceedButton = true,
    awaitConfirmation = true,
    assertPortfolioRefreshScopedToSendNetwork = true,
    broadcast = 'mocked'
  }: {
    sendToken: Token
    // The token a swap or bridge receives. A fast bridge can complete inside the refresh window,
    // and the app then refreshes the portfolio of its network too
    receiveToken?: Token
    feeToken?: Token
    payWithGasTank?: boolean
    // The BA pays the fee also for other accounts, so the Ledger BA test covers paying from another account
    feePayerAddress?: string
    message: string
    ledgerSimulatorControls?: SpeculosDevice
    holdProceedButton?: boolean
    awaitConfirmation?: boolean
    // When true, asserts that broadcasting a transaction refreshes the portfolio ONLY for the send
    // token's network (a guard against a past regression that refreshed every enabled network).
    // The check captures all portfolio RPC calls during a short window after broadcast and assumes
    // the broadcast is their only trigger — true only for an isolated test. In a long-lived shared
    // session the app's periodic (every 2 min) all-network portfolio refresh can land inside that
    // window and fail the check, so shared-state callers must set this to false.
    assertPortfolioRefreshScopedToSendNetwork?: boolean
    // 'mocked' answers the broadcast without reaching a chain, also when the fee is within the limit
    broadcast?: BroadcastMode
  }): Promise<BroadcastMode> {
    // Proceed
    if (holdProceedButton) {
      await this.proceedToSign()
    } else {
      await this.expectButtonEnabled(selectors.transaction.proceedBtn)
      await this.click(selectors.transaction.proceedBtn)
    }

    // approve the high impact modal if appears
    await this.handlePriceWarningModals()

    // Select slow speed
    await this.selectSlowFeeSpeed(this.page)

    // Select the fee token, from the Gas Tank when payWithGasTank is set. Without a fee token the
    // app's default fee option pays.
    if (feeToken) {
      await this.selectFeeToken(feePayerAddress, feeToken, payWithGasTank)
    }

    // Sign & Broadcast
    // The signing authentication (password/biometrics re-confirmation) modal is mobile-only -
    // on web the keystore signs directly once signButton is clicked, with nothing further to
    // confirm here.
    const broadcastMode = await this.signTransaction({
      signPage: this.page,
      broadcastMode: broadcast,
      signButton: this.page.getByTestId(selectors.signButton),
      successLocator: this.page
        .getByTestId(selectors.transaction.confirmingYourTransactionText)
        .or(this.page.getByTestId(selectors.txnStatus)),
      beforeSignClick: async () => {
        // Starts at the first press, so a slow signing step can't catch the periodic refresh
        await this.monitorRequests()
        await ledgerSimulatorControls?.resetEvents()
      },
      afterSignClick: async () => {
        if (!ledgerSimulatorControls) return

        if (payWithGasTank) {
          await ledgerSimulatorControls.signSmartAccountTransaction()
        } else {
          await ledgerSimulatorControls.signTransaction()
        }
      }
    })

    // The refresh starts a moment after the broadcast, so the requests are collected for a fixed
    // window. A condition wait cannot prove that no other network is refreshed.
    if (assertPortfolioRefreshScopedToSendNetwork) {
      await this.page.waitForTimeout(PORTFOLIO_REFRESH_WINDOW_MS)
    }

    // Validate requests
    const { rpc } = this.getCategorizedRequests()

    this.stopMonitorRequests()

    // Verify that portfolio updates run only for the send token network, and for the receive
    // token network of a bridge.
    // A previous regression was triggering updates on all enabled networks after a broadcast,
    // which caused a significant performance downgrade.
    // Skipped in shared state (see assertPortfolioRefreshScopedToSendNetwork above): the
    // periodic all-network portfolio refresh can overlap the monitoring window there.
    if (assertPortfolioRefreshScopedToSendNetwork) {
      const refreshedChainNames = [
        ...new Set(
          receiveToken ? [sendToken.chainName, receiveToken.chainName] : [sendToken.chainName]
        )
      ]
      const refreshedRpcUrls = refreshedChainNames.map(
        (chainName) => `${AMBIRE_RPC_URL}/${chainName}`
      )

      expect(
        rpc.every((req) => refreshedRpcUrls.includes(req)),
        `Invalid portfolio update behavior detected.
   After a broadcast, the portfolio must be refreshed only for *${refreshedChainNames.join(', ')}*.
   However, RPC requests were also made for other networks: ${rpc.toString()}`
      ).toEqual(true)
    }

    if (awaitConfirmation) {
      // validate success message
      const timeout = 30000
      await this.compareText(selectors.txnStatus, message, { timeout })
    }

    // Close page
    await this.click(selectors.closeProgressModalButton)

    return broadcastMode
  }

  async checkRecepientTransactionOnExplorer({
    newPage,
    options
  }: {
    newPage: Page
    recepientAddress: string
    options?: { expectedTransactionsCount?: number }
  }): Promise<void> {
    const expectedTransactionsCount = options?.expectedTransactionsCount ?? 1

    await expect(newPage.getByTestId(selectors.transaction.explorer.txnSignedStep)).toContainText(
      'Signed'
    )

    const details = newPage.getByTestId(selectors.transaction.explorer.txnProgressStep)
    await expect(details).toContainText('Transaction details')

    const blocks = details.locator('[data-testid^="recipient-address-"]')
    await expect(blocks).toHaveCount(expectedTransactionsCount)

    for (let i = 0; i < expectedTransactionsCount; i += 1) {
      const block = blocks.nth(i)
      if (!(await block.getByText('Amount').isVisible())) {
        await block.getByText('Send', { exact: true }).click()
      }
      await expect(block).toContainText('0.001')
      await expect(block).toContainText('USDC')
    }

    await expect(
      newPage.getByTestId(selectors.transaction.explorer.txnConfirmedStep)
    ).toContainText('confirmed')

    await newPage.close()
  }
}
