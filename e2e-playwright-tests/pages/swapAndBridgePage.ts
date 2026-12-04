import { typeText } from 'common-helpers/typeText'
import locators from 'constants/locators'
import selectors, { SELECTORS } from 'constants/selectors'
import { SpeculosDevice } from 'libs/speculos-device/device'

import { expect, Locator, Page } from '@playwright/test'

import Token from '../interfaces/token'
import { BroadcastMode } from '../utils/broadcastMock'
import { BasePage, FeeOption } from './basePage'

// The amount mode switch shows this until the app has priced the typed amount
const EMPTY_FIAT_AMOUNT_LABEL = '$0'

/** The unit of the amount typed in the send field, named as in the app. */
export type AmountFieldMode = 'token' | 'fiat'

export class SwapAndBridgePage extends BasePage {
  // General function
  roundAmount(amount, place = 2) {
    // ToDo: Check if values should be int-ed or rounded. Values are currently int-ed
    const multipla = 10 ** place
    return Math.trunc(amount * multipla) / multipla
  }

  // General function
  async getElement(selector) {
    const element = await this.page.$(selector)
    expect(element).not.toBeNull()
    return element
  }

  // General function
  async verifyIfOnSwapAndBridgePage() {
    await expect(this.page.getByText('Swap & Bridge', { exact: true })).toBeVisible()
    expect(this.page.url()).toContain('/swap-and-bridge')
  }

  async getAmount(selector: string) {
    const amountText = await this.getValue(selector) // getting amount with suffix e.g. 1.01 DAI
    const amountNumber = parseFloat(amountText?.trim().split(' ')[0] ?? '0')
    return amountNumber
  }

  async enterNumber(new_amount, is_valid = true) {
    const message = 'Something went wrong! Please contact support'
    // Enter the amount
    await typeText(this.page, SELECTORS.fromAmountInputSab, new_amount.toString())
    // Assert if the message should be displayed
    if (is_valid) {
      await expect(this.page.locator(`span:has-text("${message}")`)).not.toBeVisible()
    } else {
      await expect(this.page.locator(`span:has-text("${message}")`)).toBeVisible()
    }
  }

  async switchTokensOnSwapAndBridge() {
    const fromTokenDropdown = this.page.getByTestId(selectors.swapAndBridge.fromTokenDropdown)
    const fromTokenTextBeforeSwitch = await fromTokenDropdown.innerText()

    // Click the switch Tokens button
    await this.click(selectors.switchTokensTooltipSab)
    await expect(fromTokenDropdown).not.toHaveText(fromTokenTextBeforeSwitch)

    // Ensure the tokens are switched
    // TODO: on FE these selectors return object not string like before
    // expect(this.getText(selectors.sendTokenSab)).toContain('WALLET') // after switch WALLET (Ambire Wallet)0x0Bb...2b80
    // expect(this.getText(selectors.receiveTokenSab)).toContain('USDC') // after switch USDC (USD Coin)0x833...2913
  }

  async openSwapAndBridge() {
    if (!this.page.url().includes('/swap-and-bridge')) {
      await this.click(selectors.dashboard.swapAndBridgeButton)
      await this.verifyIfOnSwapAndBridgePage()
    } else {
      await this.page.reload()
    }
  }

  // TODO: refactor this method
  /** Fills the swap form. With `amountFieldMode` 'fiat', `send_amount` is in USD. */
  async prepareSwapAndBridge(
    send_amount: number,
    fromToken: Token,
    toToken: Token,
    amountFieldMode: AmountFieldMode = 'token'
  ) {
    await this.openSwapAndBridge()
    try {
      await this.selectSendToken(fromToken)
      // The receive network does not follow the send token, so select it explicitly.
      await this.selectReceiveNetwork(toToken)
      await this.selectReceiveToken(toToken)

      // If checking prepareSwapAndBridge functionality without providing send amount
      if (send_amount === null) {
        return null
      }

      // If a valid send amount is not provided
      if (send_amount <= 0) {
        throw new Error('send_amount" must be greater than 0')
      }

      if (amountFieldMode === 'fiat') await this.switchSendAmountToFiat(fromToken)

      // Enter the amount
      await this.page.getByTestId(selectors.fromAmountInputSab).fill(send_amount.toString())

      // TODO: Implement verifyRouteFound
      // await verifyRouteFound()
    } catch (error) {
      console.error(`[ERROR] Prepare Swap & Bridge Page Failed: ${error.message}`)
      throw error
    }
  }

  /**
   * Makes the send field take a USD amount. The app keeps the mode between swaps, so it switches
   * only when the field is still in token mode.
   */
  async switchSendAmountToFiat(sendToken: Token) {
    // The receive amount has the same test ID, and shows below the send one
    const amountModeSwitch = this.page.getByTestId(selectors.switchCurrencySab).first()

    // The switch shows once the send token has a price
    await expect(amountModeSwitch).toBeVisible()
    // In USD mode the switch shows the amount in the send token
    if (!(await amountModeSwitch.innerText()).includes(sendToken.symbol)) {
      await amountModeSwitch.click()
    }
    await expect(amountModeSwitch).toContainText(sendToken.symbol)
  }

  async selectSendToken(sendToken: Token) {
    await this.clickOnMenuToken(sendToken, selectors.swapAndBridge.fromTokenDropdown)
  }

  async selectReceiveToken(receiveToken: Token) {
    await this.clickOnMenuToken(receiveToken, selectors.swapAndBridge.receiveTokenDropdown)
  }

  // Open the network selector and pick the network matching the receive token's chain before selecting
  // the receive token, otherwise the receive list stays on whatever network the form happened to default to.
  async selectReceiveNetwork(receiveToken: Token) {
    await this.waitForSheetsClosed()
    await this.click(selectors.swapAndBridge.receiveNetworkDropdown)
    await this.page
      .getByTestId(selectors.bottomSheet)
      .getByTestId(`option-${receiveToken.chainId}`)
      .click()
  }

  async verifyIfSwitchIsActive(reference = true) {
    const switchButton = this.page
      .getByTestId(selectors.switchTokensTooltipSab)
      .locator(':scope > *')
      .first()

    await expect
      .poll(async () => (await switchButton.getAttribute('aria-disabled')) !== 'true')
      .toBe(reference)
  }

  async verifySendMaxTokenAmount(fromToken: Token) {
    await this.openSwapAndBridge()
    await this.selectSendToken(fromToken)
    await this.click(selectors.maxAmountButton)

    const maxLable = this.page.getByTestId(selectors.maxAvailableAmount)
    const amountInput = this.page.getByTestId(selectors.fromAmountInputSab)

    let rawMaxLable = ''
    let maxBalance = NaN
    let sendAmount = NaN

    await expect
      .poll(
        async () => {
          rawMaxLable = ((await maxLable.textContent()) ?? '').trim()
          maxBalance = parseFloat(rawMaxLable)
          sendAmount = parseFloat(await amountInput.inputValue())

          if (!Number.isFinite(maxBalance) || !Number.isFinite(sendAmount)) return false

          const decimals = (rawMaxLable.split('.')[1] ?? '').replace(/\D.*/, '').length // will break on Tokens that start with numbers which we don't use in tests ATM
          return Math.abs(maxBalance - sendAmount) <= Math.pow(10, -decimals)
        },
        {
          timeout: 15000,
          message: `max label never matched with input for token ${fromToken.symbol}`
        }
      )
      .toBe(true)

    console.log(
      `Token: ${fromToken.symbol} | label: "${rawMaxLable}" | ` +
        `maxBalance: ${maxBalance} | sendAmount: ${sendAmount}`
    )
  }

  async verifyDefaultReceiveToken(sendToken: Token, receiveToken: Token): Promise<void> {
    await this.openSwapAndBridge()
    await this.selectSendToken(sendToken)

    // The receive network does not follow the send token, so select it explicitly.
    await this.selectReceiveNetwork(receiveToken)

    await this.openTokenMenu(selectors.swapAndBridge.receiveTokenDropdown)
    await this.page.getByTestId(selectors.searchInput).fill(receiveToken.symbol)

    const tokenLocator = this.page
      .getByTestId(selectors.bottomSheet)
      .getByTestId(`option-${receiveToken.address}.${receiveToken.chainId}`)
    await expect(tokenLocator).toBeVisible()
  }

  async verifyNonDefaultReceiveToken(sendToken: Token, receiveToken: Token) {
    await this.openSwapAndBridge()
    await this.selectSendToken(sendToken)

    await this.openTokenMenu(selectors.swapAndBridge.receiveTokenDropdown)

    await this.page.getByTestId(selectors.searchInput).fill(receiveToken.symbol, { timeout: 5000 })
    await expect(
      this.page.getByText('Not found. Try with token address?').filter({ visible: true })
    ).toBeVisible()

    await this.page.getByTestId(selectors.searchInput).fill(receiveToken.address, { timeout: 5000 })
    await expect(
      this.page
        .getByText('Not found. Wrong receive network or unsupported token?')
        .filter({ visible: true })
    ).toBeVisible()
  }

  async rejectTransaction(): Promise<void> {
    // "Select route" step may take more time to appear, as it depends on the Li.Fi response.
    await this.page.waitForSelector(locators.selectRouteButton, {
      state: 'visible',
      timeout: 15000
    })
    await this.click(selectors.addToBatchButton)

    // approve high impact modal
    await this.handlePriceWarningModals()

    await this.click(selectors.goDashboardButton)
    await this.click(selectors.bannerButtonReject) // TODO: this ID gives 4 results on Dashboard page
    await expect(this.page.getByText('Transaction waiting to be').first()).not.toBeVisible()
  }

  async proceedTransaction(
    ledgerSimulatorControls?: SpeculosDevice,
    broadcast: BroadcastMode = 'real',
    feeOption?: FeeOption
  ): Promise<BroadcastMode> {
    // "Select route" step may take more time to appear, as it depends on the Li.Fi response.
    await this.page.waitForSelector(locators.selectRouteButton, {
      state: 'visible',
      timeout: 12000
    })
    await this.click(selectors.addToBatchButton)

    // approve the high impact modal if appears
    await this.handlePriceWarningModals()

    await this.click(selectors.goDashboardButton)

    const openTransactionButton = this.page.getByTestId(selectors.bannerButtonOpen).first()
    await openTransactionButton.waitFor({ state: 'visible' })

    const newPage = await this.handleNewPage(openTransactionButton)
    return this.signTransactionPage(newPage, ledgerSimulatorControls, broadcast, feeOption)
  }

  /** Selects the slow fee speed on a sign screen and waits until the shown fee is the slow one. */
  async selectSlowFeeSpeed(signPage: Page) {
    const feeSpeedSelect = signPage.getByTestId(selectors.transaction.feeSpeedSelectDropdown)

    await feeSpeedSelect.click()
    await signPage.getByTestId(selectors.transaction.feeSpeedSlow).first().click()
    // The speed and its fee come from the same state update, so the fee is read after this
    await expect(feeSpeedSelect.getByTestId(selectors.transaction.feeSpeedSlow)).toBeVisible()
  }

  /** Signs at slow speed, with the given fee option or else the app's default, and waits for the transaction to land. Returns how it was sent: mocked when asked or when the fee is above the test fee limit. */
  async signTransactionPage(
    page: Page,
    ledgerSimulatorControls?: SpeculosDevice,
    broadcast: BroadcastMode = 'real',
    feeOption?: FeeOption
  ): Promise<BroadcastMode> {
    const signButton = page.getByTestId(selectors.signTransactionButton)

    // A new fee option resets the speed, so the speed is picked after it
    if (feeOption) {
      const { paidByAddress, token, onGasTank } = feeOption
      await this.selectFeeToken(paidByAddress, token, onGasTank, page)
    }

    await this.selectSlowFeeSpeed(page)

    const broadcastMode = await this.signTransaction({
      signPage: page,
      signButton,
      broadcastMode: broadcast,
      successLocator: page.getByTestId(selectors.transaction.explorer.txnSignedStep),
      beforeSignClick: async () => {
        await ledgerSimulatorControls?.resetEvents()
      },
      afterSignClick: async () => {
        await ledgerSimulatorControls?.signSmartAccountTransaction()
      }
    })

    await this.waitForTransactionToLand(page, broadcastMode)

    // close transaction progress pop up
    await page.locator(selectors.closeTransactionProgressPopUpButton).click()

    return broadcastMode
  }

  async switchUSDValueOnSwapAndBridge(sendToken: Token, sendAmount?: number): Promise<void> {
    const amountInput = this.page.getByTestId(selectors.fromAmountInputSab)
    const amountModeSwitch = this.page.getByTestId(selectors.switchCurrencySab)

    await this.openSwapAndBridge()
    await this.selectSendToken(sendToken)

    // The amount field takes input only once the token sheet has closed
    await this.waitForSheetsClosed()
    await expect(amountInput).toBeEditable()

    await this.entertext(selectors.fromAmountInputSab, sendAmount.toString())
    // A flip before the amount is priced would convert an empty value
    await expect(amountModeSwitch).not.toHaveText(EMPTY_FIAT_AMOUNT_LABEL)
    const [usdOldAmount, currency] = await this.getUSDTextContent()
    expect(currency).toBe('$')
    const oldAmount = await this.getAmount(selectors.fromAmountInputSab)
    await this.click(selectors.flipIcon)
    await expect(amountModeSwitch).toContainText(sendToken.symbol)

    const [usdNewAmount, newCurrency] = await this.getUSDTextContent()
    const newAmount = this.roundAmount(await this.getAmount(selectors.fromAmountInputSab))
    expect(Math.abs(oldAmount - usdNewAmount)).toBeLessThanOrEqual(0.2)
    expect(Math.abs(usdOldAmount - newAmount)).toBeLessThanOrEqual(0.2)
    expect(newCurrency).toBe(sendToken.symbol)

    // Flip back
    await this.click(selectors.flipIcon)
    await expect(amountModeSwitch).not.toContainText(sendToken.symbol)

    const [usdSecondAmount, secondCurrency] = await this.getUSDTextContent()
    // const secondAmount = await this.getSendAmount()
    const secondAmount = await this.getAmount(selectors.fromAmountInputSab)

    expect(Math.abs(newAmount - usdSecondAmount)).toBeLessThanOrEqual(0.2)
    expect(Math.abs(usdNewAmount - secondAmount)).toBeLessThanOrEqual(0.2)
    expect(secondCurrency).toBe('$')
  }

  async getUSDTextContent(): Promise<[number, string]> {
    const content = await this.page
      .getByTestId(selectors.switchCurrencySab)
      .innerText({ timeout: 10000 })

    let currency: string | null = null
    let amount: string | null = null

    if (/\$/.test(content)) {
      const match = content.match(/^([^0-9\s]+)?([\d,.]+)/)
      currency = match?.[1] || ''
      amount = match?.[2] || ''
    } else {
      const match = content.match(/([\d,.]+)\s*([\w.]+)$/)
      amount = match?.[1] || ''
      currency = match?.[2] || ''
    }

    return [Number(amount.replace(/,/g, '')), currency]
  }

  async verifyAutoRefreshRoute(): Promise<void> {
    const routeSelector = this.page.getByTestId('select-route')
    await routeSelector.waitFor({ state: 'hidden', timeout: 65000 })
    const didReappear = await routeSelector
      .waitFor({ state: 'visible', timeout: 65000 })
      .then(() => true)
      .catch(() => false)
    expect(didReappear).toBe(true)
  }

  getRouteProviderName(route: Locator): Locator {
    return route.getByTestId(selectors.swapAndBridge.routeStepProtocol).first()
  }

  async clickOnSecondRoute(): Promise<void> {
    const selectedRoute = this.page
      .getByTestId(selectors.swapAndBridge.selectedRoute)
      .filter({ visible: true })

    const otherRoute = this.page
      .getByTestId(selectors.swapAndBridge.unselectedRoute)
      .filter({ visible: true })
      .first()

    await this.click(selectors.selectRouteButton)
    await expect(selectedRoute).toBeVisible()
    if (!(await otherRoute.isVisible())) {
      throw new Error(
        'Expected at least 2 routes to choose from, but only the selected one came back'
      )
    }

    const otherProviderName = await this.getRouteProviderName(otherRoute).innerText()
    await otherRoute.click()

    // The sheet closes only after the new route is estimated, so reopen it to read the selection
    await this.click(selectors.selectRouteButton)
    await expect(this.getRouteProviderName(selectedRoute)).toHaveText(otherProviderName)
  }

  async prepareBridgeTransaction(
    sendAmount: number,
    sendToken: Token,
    receiveToken: Token
  ): Promise<string | null> {
    await this.openSwapAndBridge()
    await this.selectSendToken(sendToken)
    try {
      // The receive network does not follow the send token, so select it explicitly.
      await this.selectReceiveNetwork(receiveToken)

      // Select receive token by address
      await this.selectReceiveToken(receiveToken)

      // Validate sendAmount
      if (sendAmount === null) return null
      if (sendAmount <= 0) throw new Error('sendAmount must be greater than 0')

      await this.page.getByTestId(selectors.fromAmountInputSab).fill(sendAmount.toString())

      const isFollowUp = await this.page
        .waitForSelector(selectors.confirmFollowUpTxn, { timeout: 6000 })
        .catch(() => null)
      if (isFollowUp) {
        await this.click(selectors.confirmFollowUpTxn)
      }

      return 'Proceed'
    } catch (error) {
      console.error(`[ERROR] Prepare Bridge Transaction Failed: ${error.message}`)
      throw error
    }
  }

  async batchAction(): Promise<void> {
    // Wait for the route/quote to be ready before adding to the batch. The "Select route" step
    // depends on the provider response.
    await this.page.waitForSelector(locators.selectRouteButton, {
      state: 'visible',
      timeout: 15000
    })
    await expect(this.page.getByTestId(selectors.addToBatchButton)).toBeEnabled()
    await this.click(selectors.addToBatchButton)

    // approve high impact modal
    await this.handlePriceWarningModals()

    const addMoreButton = this.page.getByTestId(selectors.addMoreButton)
    await expect(addMoreButton).toBeVisible({ timeout: 15000 })
    await this.click(selectors.addMoreButton)
  }

  async batchActionWithSign(
    fromToken: Token,
    broadcast: BroadcastMode = 'real'
  ): Promise<BroadcastMode> {
    // Same estimation race as in batchAction: wait for the route to be ready before adding to
    // the batch instead of relying on a fixed pause.
    await this.page.waitForSelector(locators.selectRouteButton, {
      state: 'visible',
      timeout: 15000
    })
    await expect(this.page.getByTestId(selectors.addToBatchButton)).toBeEnabled()
    await this.click(selectors.addToBatchButton)

    // approve high impact modal
    await this.handlePriceWarningModals()

    await this.click(selectors.goDashboardButton)

    const openTransactionButton = this.page.getByTestId(selectors.bannerButtonOpen).first()

    const newPage = await this.handleNewPage(openTransactionButton)
    return this.signBatchTransactionsPage(newPage, fromToken, broadcast)
  }

  /** Signs a batch at slow speed and waits for it to land. Returns how it was sent: mocked when asked or when the fee is above the test fee limit. */
  async signBatchTransactionsPage(
    page: Page,
    fromToken: Token,
    broadcast: BroadcastMode = 'real'
  ): Promise<BroadcastMode> {
    const signButton = page.getByTestId(selectors.signTransactionButton)

    await this.selectSlowFeeSpeed(page)

    await expect(signButton).toBeVisible({ timeout: 5000 })
    await expect(signButton).toBeEnabled({ timeout: 5000 })
    const broadcastMode = await this.verifyBatchTransactionDetails(page, fromToken, broadcast)
    await this.waitForTransactionToLand(page, broadcastMode)

    return broadcastMode
  }

  // TODO: lots of different cases, refactor
  /** Checks the batched swaps of `fromToken` and signs them. Returns how they were sent, as a gas fee that rose above the test fee limit mocks the broadcast. */
  async verifyBatchTransactionDetails(
    page: Page,
    fromToken: Token,
    broadcastMode: BroadcastMode = 'real'
  ): Promise<BroadcastMode> {
    // searching for exact route name e.g. LI.FI
    const knownRoutes = ['LI.FI', 'SocketGateway', 'Execute', 'Approve']
    const extractRoute = (rowText: string) =>
      rowText
        .trim()
        .split(/\s+/)
        .find((t) => knownRoutes.includes(t)) || ''

    // check first row
    const firstRow = await page.getByTestId('recipient-address-0').innerText() // grab entire row on transaction page
    const firstRouteSelector = extractRoute(firstRow)

    // for either LI.FI or Socket transaction name is GrantApproval with amount and token name
    await expect(page.getByTestId('recipient-address-0')).toContainText(fromToken.symbol)
    // Execute because of uniswap
    expect(['LI.FI', 'SocketGateway', 'Execute', 'Approve']).toContain(firstRouteSelector)

    // check second row
    // const secondRow = await page.getByTestId('recipient-address-1').innerText()
    // const secondRouteSelector = secondRow.trim().split(/\s+/).pop() || ''

    // if (secondRouteSelector === 'WALLET') {
    //   // in case its socket route transaction name is Swap with amount
    //   await expect(page.getByTestId('recipient-address-1')).toHaveText(/Swap.*USDC/)
    //   // in case its socket route transaction name is Swap with amount
    // } else if (secondRouteSelector === 'LI.FI') {
    //   await expect(page.getByTestId('recipient-address-1')).toHaveText(/Swap\/Bridge.*/) // in case its LIFI route transaction name is Swap/Bridge
    // }
    await expect(page.getByTestId('recipient-address-1')).toHaveText(/Swap|Execute/)

    // check third row
    const thirdRow = await page.getByTestId('recipient-address-2').innerText()
    const thirdRouteSelector = extractRoute(thirdRow)

    // for either LI.FI or Socket transaction name is GrantApproval with amount and token name
    await expect(page.getByTestId('recipient-address-2')).toContainText(fromToken.symbol)
    // Execute because of uniswap
    expect(['LI.FI', 'SocketGateway', 'Execute', 'Approve']).toContain(thirdRouteSelector)

    // check fourth row
    // const fourthRow = await page.getByTestId('recipient-address-3').innerText()
    // const fourthRouteSelector = fourthRow.trim().split(/\s+/).pop() || ''

    // if (secondRouteSelector === 'WALLET') {
    //   // in case of Socket route transaction name is Swap with amount and token name
    //   await expect(page.getByTestId('recipient-address-3')).toHaveText(/Swap/)
    // } else if (secondRouteSelector === 'LI.FI') {
    //   await expect(page.getByTestId('recipient-address-3')).toHaveText(/Swap/) // in case of LIFI route transaction name is Swap
    // }
    await expect(page.getByTestId('recipient-address-3')).toHaveText(/Swap|Execute/)

    // The Sign button only becomes enabled once the transaction details panel (a
    // react-native-web ScrollView, not the page itself) has been scrolled within 40px of its
    // bottom - see `isCloseToBottom`/`handleScroll` in SignAccountOpScreen.tsx.
    const signButton = page.getByTestId(selectors.signTransactionButton)
    const transactionDetailsPanel = page.getByTestId(selectors.signAccountOpScrollView)

    await expect(async () => {
      await transactionDetailsPanel.evaluate((el: HTMLElement) => {
        el.scrollTop = el.scrollHeight
      })
      await expect(signButton).not.toHaveAttribute('aria-disabled', 'true')
    }).toPass({ timeout: 30000 })

    // Signing auth modal; not required in all tests
    // sign transaction
    return this.signTransaction({
      signPage: page,
      signButton,
      broadcastMode,
      successLocator: page.getByTestId(selectors.transaction.explorer.txnSignedStep)
    })
  }

  async getCurrentBalance() {
    const amountText = await this.page.getByTestId(selectors.dashboardGasTankBalance).innerText()
    const amountNumber = parseFloat(amountText.replace(/[^\d.]/g, ''))

    return amountNumber
  }

  // TODO: use this method to check activity tab after POM refactor
  async checkSendTransactionOnActivityTab() {
    await this.click(selectors.dashboard.activityTabButton)

    // open transaction modal
    const firstTransaction = this.page.locator(selectors.dashboard.activityTabConfirmedPill)
    await firstTransaction.first().waitFor({ state: 'visible' })
    await firstTransaction.first().click()

    // When tests are ran in isolation, there would be only 1 txn in the activity tab.
    // But when they are ran in a shared state, we check only the latest one txn, i.e. the first one in the list.
    // const firstApprovalTransaction = this.page
    //   .locator(selectors.dashboard.grantApprovalText)
    //   .first()

    await this.compareText(selectors.dashboard.activityTransactionConfirmed, 'Confirmed')
    // await expect(firstApprovalTransaction).toContainText('Approve')
  }
}
