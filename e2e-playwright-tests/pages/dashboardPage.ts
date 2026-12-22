import locators from 'constants/locators'
import selectors from 'constants/selectors'
import BootstrapContext from 'interfaces/bootstrapContext'
import Tabs from 'interfaces/tabs'
import Token from 'interfaces/token'

import { expect, Page } from '@playwright/test'

import { BasePage, parseUsdAmount } from './basePage'

const SELECT_ACCOUNT_TIMEOUT = 15000
const PORTFOLIO_READY_TIMEOUT_MS = 60000
const SHORT_ADDRESS_END_CHARS = 4

/**
 * Reads a USD amount shown in the app. Throws when it is not a number, so a check never passes on
 * an amount it could not read.
 */
const readShownUsdAmount = (amountText: string, whatItIs: string) => {
  const amount = parseUsdAmount(amountText)
  if (!Number.isFinite(amount)) throw new Error(`Could not read ${whatItIs} (got "${amountText}")`)

  return amount
}

/** Reads the USD amounts shown in the app, by the test ID of the element each is in */
const readShownUsdAmountsByTestId = (amountTextsByTestId: string[][]): Record<string, number> =>
  Object.fromEntries(
    amountTextsByTestId.map(([testId = '', amountText = '']) => [
      testId,
      readShownUsdAmount(amountText, testId)
    ])
  )

const networkDropdownByTab: Record<Tabs, string> = {
  tokens: selectors.dashboard.tokensNetworksDropdownButton,
  collectibles: selectors.dashboard.nftNetworkDropdownButton,
  defi: selectors.dashboard.defiNetworkDropdownButton,
  activity: selectors.dashboard.activityNetworkDropdownButton
}

const tokenBalanceTestId = (token: Token) => `token-balance-${token.address}.${token.chainId}`

export class DashboardPage extends BasePage {
  extensionURL: string

  constructor(opts: BootstrapContext) {
    super(opts)
    this.extensionURL = opts.extensionURL
  }

  async navigateToDashboard() {
    await this.navigateToURL(`${this.extensionURL}/tab.html#/`)
  }

  /**
   * Selects the account through the account switcher and waits until the wallet has saved it and
   * the dashboard shows it.
   */
  async selectAccount(accountAddr: string) {
    await this.navigateToDashboard()
    await this.click(selectors.accountSelectBtn)
    await this.click(selectors.accountRow(accountAddr))

    await expect
      .poll(() => this.getSelectedAccount(), {
        message: `selecting ${accountAddr} in the account switcher`,
        timeout: SELECT_ACCOUNT_TIMEOUT
      })
      .toBe(accountAddr)
    // The button shows a shortened address
    await expect(this.page.getByTestId(selectors.accountSelectBtn)).toContainText(
      accountAddr.slice(-SHORT_ADDRESS_END_CHARS)
    )
  }

  /**
   * Waits until every network of the portfolio has loaded. The token list builds only the rows
   * near the screen, so a long list gets its footer only once it is scrolled to its end
   */
  async waitForPortfolioLoaded() {
    const tokenRows = this.page.locator(selectors.dashboard.tokenUsdValues)
    const tokensListFooter = this.page.getByTestId(selectors.dashboard.tokensListFooter)
    await expect(async () => {
      const lastBuiltTokenRow = tokenRows.last()
      if (await lastBuiltTokenRow.count()) await lastBuiltTokenRow.scrollIntoViewIfNeeded()
      expect(
        await tokensListFooter.count(),
        'the token list ends with its footer, shown once every network has loaded'
      ).toBe(1)
    }).toPass({ timeout: PORTFOLIO_READY_TIMEOUT_MS })
  }

  /** Waits until every network of the portfolio has loaded, and returns the total balance in USD */
  async getTotalBalanceUsd(): Promise<number> {
    await this.waitForPortfolioLoaded()
    const totalBalanceText = await this.page.getByTestId(selectors.fullBalance).innerText()

    return readShownUsdAmount(totalBalanceText, 'the total balance')
  }

  /**
   * The USD value of each token the dashboard lists on a network, by the token's test ID. Waits
   * until every network has loaded, so a list without the network's tokens is final.
   */
  async getNetworkTokenUsdValues(chainId: string): Promise<Record<string, number>> {
    await this.waitForPortfolioLoaded()
    const usdValues = await this.page
      .locator(selectors.dashboard.networkTokenUsdValues(chainId))
      .evaluateAll((elements) =>
        elements.map((element) => [
          element.getAttribute('data-testid') ?? '',
          element.textContent ?? ''
        ])
      )

    return readShownUsdAmountsByTestId(usdValues)
  }

  /**
   * The balance in USD of each DeFi app on the DeFi tab, by its test ID. Opens the tab and waits
   * for the apps in `expectedPositionTestIds`, as the positions load one by one.
   */
  async getDefiPositionBalancesUsd(
    expectedPositionTestIds: string[]
  ): Promise<Record<string, number>> {
    await this.click(selectors.dashboard.defiTabButton)
    await Promise.all(
      expectedPositionTestIds.map((testId) =>
        expect(this.page.getByTestId(testId)).toBeVisible({ timeout: PORTFOLIO_READY_TIMEOUT_MS })
      )
    )

    const balances = await this.page
      .locator(selectors.dashboard.defiPositions)
      .evaluateAll(
        (positions, balanceTestId) =>
          positions.map((position) => [
            position.getAttribute('data-testid') ?? '',
            position.querySelector(`[data-testid="${balanceTestId}"]`)?.textContent ?? ''
          ]),
        selectors.dashboard.defiPositionBalance
      )

    return readShownUsdAmountsByTestId(balances)
  }

  /** The USD value of a token on the dashboard, or 0 when it has no row there, like with no balance or a collapsed dust amount. Throws when the row shows no price. */
  async getTokenUsdValue(token: Token): Promise<number> {
    const usdValue = this.page.getByTestId(
      selectors.dashboard.tokenUsdValue(token.address, token.chainId)
    )
    if (!(await usdValue.count())) return 0

    const usdValueText = await usdValue.innerText()
    const usdAmount = parseUsdAmount(usdValueText)

    if (!Number.isFinite(usdAmount)) {
      throw new Error(`Could not read the USD value of ${token.symbol} (got "${usdValueText}")`)
    }

    return usdAmount
  }

  /**
   * Opens the dashboard and returns the token worth more in USD as `fromToken`. A swap or a
   * bridge from it moves the funds toward the other token, so over many runs they flow back and
   * forth instead of running out. Token amounts cannot be compared, as the prices differ.
   */
  async orderTokensByUsdValue(
    tokenA: Token,
    tokenB: Token
  ): Promise<{ fromToken: Token; toToken: Token }> {
    await this.navigateToDashboard()
    // A token row may be missing only because its network has not loaded yet, so each token waits
    // for its own row, or for every network to load when it has none. One slow network that
    // holds no token of the two doesn't hold the test back
    const tokensListFooter = this.page.getByTestId(selectors.dashboard.tokensListFooter)
    await Promise.all(
      [tokenA, tokenB].map((token) =>
        expect(
          this.page
            .getByTestId(selectors.dashboard.tokenUsdValue(token.address, token.chainId))
            .or(tokensListFooter)
            .first()
        ).toBeAttached({ timeout: PORTFOLIO_READY_TIMEOUT_MS })
      )
    )

    const [usdValueA, usdValueB] = await Promise.all([
      this.getTokenUsdValue(tokenA),
      this.getTokenUsdValue(tokenB)
    ])

    if (usdValueA >= usdValueB) return { fromToken: tokenA, toToken: tokenB }

    return { fromToken: tokenB, toToken: tokenA }
  }

  // TODO: should be refactored
  async checkBalanceInAccount(): Promise<void> {
    await this.page.waitForSelector(locators.fullAmountDashboard)
    expect(this.page.url()).toContain('/dashboard')
    const amountText = await this.page.locator(locators.fullAmountDashboard).innerText()
    const amountNumber = parseUsdAmount(amountText)
    expect(amountNumber).toBeGreaterThan(0)
  }

  // TODO: should be refactored
  async checkIfTokensExist(): Promise<void> {
    const TOKEN_SYMBOLS = ['BTC', 'ETH', 'USDT']
    // await this.page.waitForFunction(() => window.location.href.includes('/dashboard'))
    await this.page.waitForSelector(locators.fullAmountDashboard)
    expect(this.page.url()).toContain('/dashboard')
    const innerTextOfTheWholePage = await this.page.innerText('body')
    const foundToken = TOKEN_SYMBOLS.find((token) => innerTextOfTheWholePage.includes(token))
    expect(foundToken).toBeTruthy()
  }

  // TODO: should be refactored
  async checkCollectibleItem(): Promise<void> {
    // await this.page.waitForFunction(() => window.location.href.includes('/dashboard'))
    await this.page.click(locators.tabNft)
    expect(this.page.url()).toContain('/dashboard')
    await this.page.waitForSelector(locators.collectionItem)
    const firstCollectiblesItem = await this.page.$$eval(
      locators.collectionItem,
      (elements) => elements[0]?.textContent ?? ''
    )
    await this.page.waitForSelector(locators.collectiblePicture)
    const collectiblePicture = await this.page.$(locators.collectiblePicture)
    if (collectiblePicture) {
      await collectiblePicture.click()
    } else {
      throw new Error('Collectible picture not found')
    }
    await this.page.waitForSelector(locators.collectibleRow)
    const modalText = await this.page.$eval(locators.collectibleRow, (el) => el.textContent)
    if (modalText) {
      expect(modalText).toContain(firstCollectiblesItem)
    } else {
      throw new Error('Modal text not found')
    }
  }

  async checkNoTransactionOnActivityTab() {
    await this.click(selectors.dashboard.activityTabButton)
    await this.compareText(
      selectors.dashboard.noTransactionOnActivityTab,
      "Ambire doesn't retrieve transactions made before installing the extension, but you can check your address on etherscan.io."
    )
  }

  /**
   * Scrolls the dashboard back to its top. Once scrolled down, the token list covers the balance
   * and the buttons below it, and Playwright doesn't scroll them back into view for a click.
   */
  private async scrollToTop() {
    await this.page.getByTestId(selectors.dashboard.tokensListFooter).evaluate((footer) => {
      for (let element = footer.parentElement; element; element = element.parentElement) {
        element.scrollTop = 0
      }
    })
  }

  /** Opens the dashboard at its top, once every network of the portfolio has loaded. */
  async openLoadedDashboard() {
    await this.navigateToDashboard()
    await this.waitForPortfolioLoaded()
    await this.scrollToTop()
  }

  /** The full balance of a token from its tooltip, as the row itself cuts the decimals. */
  async getExactTokenBalance(token: Token): Promise<string> {
    const tooltip = await this.page
      .getByTestId(selectors.dashboard.tokenBalanceDyn(token.address, token.chainId))
      .getAttribute('data-tooltip')
    if (!tooltip) throw new Error(`The ${token.symbol} balance has no tooltip`)

    return JSON.parse(tooltip).content
  }

  /** The mark on a token that shows how much of it the transactions waiting for a signature move. */
  awaitingSignatureMark(token: Token) {
    return this.page.getByTestId(
      selectors.dashboard.tokenAwaitingSignature(token.address, token.chainId)
    )
  }

  /** The banner that says the DeFi positions update after a transaction. */
  get defiPendingUpdateBanner() {
    return this.page.getByTestId(selectors.dashboard.defiPendingUpdateBanner)
  }

  async openDefiTab() {
    await this.click(selectors.dashboard.defiTabButton)
    await expect(this.page.getByTestId(selectors.dashboard.defiNetworkDropdownButton)).toBeVisible()
  }

  /** The mark on a token that shows how much of it a pending transaction moves. */
  confirmingMark(token: Token) {
    return this.page.getByTestId(selectors.dashboard.tokenConfirming(token.address, token.chainId))
  }

  /** Opens Activity and checks that its only transaction shows each of `texts`. */
  async expectSingleActivityRow(...texts: string[]) {
    await this.navigateToDashboard()
    await this.click(selectors.dashboard.activityTabButton)
    const row = this.page.getByTestId(selectors.settings.historyTransactionRow)

    for (const text of texts) {
      await expect(row.first(), `the Activity row shows "${text}"`).toContainText(text)
    }
    await expect(row, 'transactions in Activity').toHaveCount(1)
  }

  /** Opens the details of the only transaction in Activity, which has to be open already. */
  async openActivityDetails() {
    await this.page.getByTestId(selectors.settings.historyTransactionRow).click()
    const details = this.page.getByTestId(selectors.dashboard.activityTransactionDetails)
    await expect(details).toBeVisible()

    return details
  }

  /** Presses Speed up or Cancel of the pending transaction in Activity. Returns the sign screen. */
  async openReplacement(buttonTestId: string): Promise<Page> {
    await this.openActivityDetails()

    return this.handleNewPage(this.page.getByTestId(buttonTestId))
  }

  // TODO: use this method to check activity tab after POM refactor
  async checkSendTransactionOnActivityTab() {
    await this.click(selectors.dashboard.activityTabButton)
    await expect(this.page.locator(selectors.dashboard.transactionSendText)).toContainText('Send')
    await expect(this.page.locator(selectors.dashboard.confirmedTransactionPill)).toContainText(
      'Confirmed'
    )
  }

  // TODO: works only for base now
  async changeSigToolNetwork() {
    // open apps page
    await this.click(selectors.dashboard.appsButton)

    // enter search phrase
    await this.entertext(selectors.searchInput, 'SigTool')
    // wait for search result
    await expect(this.page.getByTestId(selectors.sigtool.dappWrapper)).toHaveCount(1)

    const button = this.page.getByTestId(selectors.sigtool.sigToolIconButton)
    const ethNetwork = this.page.locator(selectors.sigtool.sigToolNetworkEth)
    const baseNetwork = this.page.locator(selectors.sigtool.sigToolNetworkBase)

    await button.waitFor({ state: 'visible' })
    await button.waitFor({ state: 'attached' })
    await button.click()

    // choose network
    await ethNetwork.first().click()
    await baseNetwork.click()
  }

  async disconnectFromSigToolDapp() {
    // open apps page
    await this.click(selectors.dashboard.appsButton)

    // enter search phrase
    await this.entertext(selectors.searchInput, 'SigTool')
    // wait for search result
    await expect(this.page.getByTestId(selectors.sigtool.dappWrapper)).toHaveCount(1)

    const button = this.page.getByTestId(selectors.sigtool.sigToolIconButton)
    // A sheet's hidden copy, which it measures its height with, has the same text
    const disconnect = this.page.locator(selectors.sigtool.disconnectDapp).filter({ visible: true })

    await button.waitFor({ state: 'visible' })
    await button.waitFor({ state: 'attached' })
    await button.click()

    // disconnect
    await disconnect.click()
  }

  async searchByNetworkOnTab(searchInput: string, tabName: Tabs) {
    // open networks pagek
    await this.click(networkDropdownByTab[tabName])

    // enter search phrase
    await this.entertext(selectors.searchInput, searchInput)

    // click on searched network
    const networkSelector = this.page.locator(`//div[text()="${searchInput}"]`)
    await networkSelector.click()
  }

  /** Selects "All networks" in the network filter and waits for the dashboard to open again. */
  async clearNetworkFilterOnTab(tabName: Tabs) {
    await this.click(networkDropdownByTab[tabName])
    await this.click(selectors.dashboard.allNetworksOption)
    await expect(
      this.page.getByTestId(networkDropdownByTab[tabName]),
      'The dashboard should open again after "All networks" is selected'
    ).toBeVisible()
  }

  /** Fails unless every token shows in the token list of the dashboard. */
  async expectTokensInList(tokenList: Token[]) {
    await Promise.all(
      tokenList.map((token) =>
        expect(
          this.page.getByTestId(tokenBalanceTestId(token)),
          `${token.symbol} on ${token.chainName} should be in the token list`
        ).toBeVisible()
      )
    )
  }

  /** Fails if any of the tokens shows in the token list of the dashboard. */
  async expectTokensNotInList(tokenList: Token[]) {
    await Promise.all(
      tokenList.map((token) =>
        expect(
          this.page.getByTestId(tokenBalanceTestId(token)),
          `${token.symbol} on ${token.chainName} should not be in the token list`
        ).toBeHidden()
      )
    )
  }

  async searchByMagnifyingGlassIcon(searchInput: string) {
    await this.click(selectors.dashboard.magnifyingGlassIcon)
    await this.entertext(selectors.dashboard.searchInputField, searchInput)
  }

  async checkOpenTicketPage() {
    // assert text
    await this.compareText(
      selectors.dashboard.suggestProtocolText,
      'To suggest a protocol integration, '
    )
    await this.compareText(selectors.dashboard.openTicketLink, 'open a ticket.')

    // check redirection
    const selector = this.page.getByTestId(selectors.dashboard.openTicketLink)
    const newTab = await this.handleNewPage(selector)

    expect(newTab.url()).toContain('https://help.ambire.com/en')
  }
}
