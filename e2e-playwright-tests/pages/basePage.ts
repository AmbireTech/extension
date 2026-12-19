import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { JsonRpcProvider } from 'ethers'
import BootstrapContext from 'interfaces/bootstrapContext'
import Token from 'interfaces/token'

import {
  BrowserContext,
  expect,
  Locator,
  Page,
  Request as PWRequest,
  test,
  Worker
} from '@playwright/test'

import {
  BroadcastMode,
  expectBroadcastMocked,
  failJsonRpcCalls,
  hasEarlierRealBroadcast,
  JsonRpcFailure,
  recordRealBroadcast,
  startBroadcastMock,
  waitForMockedNoncesToSettle
} from '../utils/broadcastMock'
import { categorizeRequests } from '../utils/requests'

/** The highest fee, in USD, a test may pay. Above it the broadcast is mocked. */
export const MAX_TEST_FEE_USD = 0.1

/** The RPC the app uses. Add `/<chain name>` for a chain, e.g. `/base`. */
export const AMBIRE_RPC_URL = 'https://invictus.ambire.com'

/**
 * Broadcast errors after which signing again cannot send the transaction twice. Each text must
 * match the app message exactly (see the bundler broadcast in signAccountOp.ts). Errors about a
 * pending transaction are left out on purpose, because that pending transaction can be the
 * first attempt of the same test.
 */
export const RETRYABLE_BROADCAST_ERRORS = [
  'Broadcast failed because bundler was down. Please try again'
]

/**
 * Parts of the app messages for a broadcast refused because another transaction of the account
 * holds the nonce (see the broadcast errors in signAccountOp.ts). The real transaction jobs wait
 * in one queue per account, so this points to a sender outside that queue.
 */
const PENDING_TRANSACTION_ERRORS = [
  'Another transaction from this account is still waiting to be confirmed',
  'Pending transaction detected',
  'because of a pending transaction'
]

const MAX_SIGN_ATTEMPTS = 3
const MAX_ESTIMATION_RETRIES = 3
const SIGN_BUTTON_READY_TIMEOUT_MS = 30000
const SIGN_OUTCOME_TIMEOUT_MS = 30000
// The app asks the user to wait a few seconds before trying again
const BROADCAST_RETRY_DELAY_MS = 5000
/** How long tests hold a hold-to-proceed button. The button needs a little under 2 seconds. */
export const HOLD_TO_SIGN_DURATION_MS = 2000
const MAX_UNKNOWN_ERROR_TOASTS = 5
const BLOCKING_SHEET_TIMEOUT_MS = 5000
const SIGN_CLICK_TIMEOUT_MS = 5000
const TRANSACTION_LANDING_TIMEOUT_MS = 60000
const REQUIRED_CONFIRMATIONS = 1
const RECEIPT_STATUS_SUCCESS = 1
const MENU_OPEN_ATTEMPT_TIMEOUT_MS = 5000
const MENU_OPEN_TIMEOUT_MS = 30000
// How often the open tabs are checked again for the extension's own onboarding tab
const STRAY_TAB_POLL_INTERVAL_MS = 200

/** A fee option to pick on a sign screen instead of the app's default one. */
export type FeeOption = {
  paidByAddress: string
  token: Token
  onGasTank: boolean
}

type SignOutcome =
  | { kind: 'sent' }
  | { kind: 'gasFeeUpdated' }
  | { kind: 'errorToast'; testId: string; message: string }

/** Reads a USD amount shown in the app, like `$1,234.56`. */
export const parseUsdAmount = (text: string) => Number.parseFloat(text.replace(/[^0-9.]/g, ''))

/** Reads the USD amount in `locator`. Throws when it is not a number, so a fee check never passes on a value it could not read. */
const readUsdAmount = async (locator: Locator, label: string) => {
  const text = await locator.innerText()
  const amount = parseUsdAmount(text)
  if (!Number.isFinite(amount)) throw new Error(`Could not read ${label} (got "${text}")`)

  return amount
}

const getChainName = (chainId: string): string => {
  const chainName = Object.values(tokens)
    .flatMap((tokenByNetwork) => Object.values(tokenByNetwork))
    .find((token) => token?.chainId === chainId)?.chainName

  if (!chainName) throw new Error(`No known chain name for chain ID ${chainId}`)

  return chainName
}

/** Reads the query params of a benzin URL, both on the explorer and in the extension. */
const getBenzinUrlParams = (pageUrl: string): URLSearchParams => {
  const url = new URL(pageUrl)
  if (url.search) return url.searchParams

  // The extension routes with the URL hash, so its params follow the "?" inside the hash
  const queryStart = url.hash.indexOf('?')
  if (queryStart === -1) return new URLSearchParams()

  return new URLSearchParams(url.hash.slice(queryStart + 1))
}

const createRpcProvider = (chainName: string, chainId: string) =>
  new JsonRpcProvider(`${AMBIRE_RPC_URL}/${chainName}`, Number(chainId), { staticNetwork: true })

const waitForSuccessfulReceipt = async (chainId: string, txnId: string) => {
  const chainName = getChainName(chainId)
  const provider = createRpcProvider(chainName, chainId)

  try {
    const receipt = await provider.waitForTransaction(
      txnId,
      REQUIRED_CONFIRMATIONS,
      TRANSACTION_LANDING_TIMEOUT_MS
    )
    expect(receipt?.status, `Transaction ${txnId} on ${chainName} did not succeed`).toBe(
      RECEIPT_STATUS_SUCCESS
    )
  } finally {
    provider.destroy()
  }
}

const expectSignButtonReady = async (signButton: Locator) => {
  await expect(signButton).toBeVisible({ timeout: SIGN_BUTTON_READY_TIMEOUT_MS })
  await expect(signButton).not.toHaveAttribute('aria-disabled', 'true', {
    timeout: SIGN_BUTTON_READY_TIMEOUT_MS
  })
}

/** Holds the mouse down on a button for `durationMs`, for the hold-to-proceed and hold-to-sign buttons. */
export const longPressButton = async (button: Locator, durationMs: number) => {
  const page = button.page()

  await button.hover()
  await page.mouse.down()
  await page.waitForTimeout(durationMs)
  await page.mouse.up()
}

const pressSignButton = async (signPage: Page, signButton: Locator, holdToSign: boolean) => {
  if (holdToSign) {
    await longPressButton(signButton, HOLD_TO_SIGN_DURATION_MS)
    return
  }

  // Clicking Sign can be intercepted by a transient BottomSheet/overlay (e.g. a warning
  // or loading state) that briefly covers the button, silently swallowing the click.
  // Retry the whole click-and-check cycle until it actually lands, instead of a single
  // fixed-delay wait followed by one last attempt that can still fail the same way.
  // A sheet that holds the Sign button itself is the sign screen, not an overlay. The button can
  // sit in the sheet's footer, outside the content that carries the open sheet's test ID.
  const blockingSheet = signPage
    .locator(selectors.sheetRoot)
    .filter({ has: signPage.getByTestId(selectors.bottomSheet) })
    .filter({ hasNot: signButton })
    .first()
  await expect(async () => {
    if (await blockingSheet.isVisible().catch(() => false)) {
      await blockingSheet.waitFor({ state: 'hidden', timeout: BLOCKING_SHEET_TIMEOUT_MS })
    }
    await signButton.click({ timeout: SIGN_CLICK_TIMEOUT_MS })
  }).toPass({ timeout: SIGN_BUTTON_READY_TIMEOUT_MS })
}

/**
 * Waits until the sign screen has an estimate, and presses the retry button of a bundler warning,
 * up to `MAX_ESTIMATION_RETRIES` times. The warning can show next to a ready Sign button, as the
 * app lets the user sign with fewer fee options. After the last retry it returns without waiting,
 * and the caller waits for the Sign button.
 */
const retryFailedEstimation = async (signPage: Page, signButton: Locator) => {
  const warning = signPage.getByTestId(selectors.transaction.bundlerWarning)
  const retryButton = signPage.getByTestId(selectors.transaction.bundlerWarningRetryButton)
  const enabled = signPage.locator(':not([aria-disabled="true"])')
  // The app disables the retry button while it estimates again
  const estimatingRetryButton = retryButton.and(signPage.locator('[aria-disabled="true"]'))

  for (let attempt = 1; attempt <= MAX_ESTIMATION_RETRIES; attempt += 1) {
    await expect(signButton.and(enabled).or(retryButton).first()).toBeVisible({
      timeout: SIGN_BUTTON_READY_TIMEOUT_MS
    })
    await expect(estimatingRetryButton).toBeHidden({ timeout: SIGN_BUTTON_READY_TIMEOUT_MS })
    if (!(await retryButton.and(enabled).isVisible())) return

    console.warn(
      `⚠️ Estimation retry ${attempt}/${MAX_ESTIMATION_RETRIES}: ${await warning.innerText()}`
    )
    await retryButton.click()
  }
}

/** Returns the test IDs of the error toasts already on the page, to tell them from later ones. */
const getShownErrorToastTestIds = (signPage: Page): Promise<string[]> =>
  signPage
    .locator(`[data-testid^="${selectors.transaction.errorToastTestIdPrefix}"]`)
    .evaluateAll((toasts) => toasts.map((toast) => toast.getAttribute('data-testid') ?? ''))

const getNewErrorToast = (signPage: Page, handledToastTestIds: string[]) => {
  const prefix = selectors.transaction.errorToastTestIdPrefix
  const excludeHandled = handledToastTestIds.map((testId) => `:not([data-testid="${testId}"])`)

  return signPage
    .locator(`[data-testid^="${prefix}"]${excludeHandled.join('')}`)
    .filter({ visible: true })
    .first()
}

const waitForSignOutcome = async (
  signPage: Page,
  successLocator: Locator,
  handledToastTestIds: string[]
): Promise<SignOutcome> => {
  const errorToast = getNewErrorToast(signPage, handledToastTestIds)
  const visibleSuccess = successLocator.filter({ visible: true })
  const visibleGasFeeUpdatedModal = signPage
    .getByTestId(selectors.transaction.previousFeeAmountText)
    .filter({ visible: true })

  await expect(visibleSuccess.or(errorToast).or(visibleGasFeeUpdatedModal).first()).toBeVisible({
    timeout: SIGN_OUTCOME_TIMEOUT_MS
  })

  if (await visibleSuccess.count()) return { kind: 'sent' }
  if (await visibleGasFeeUpdatedModal.count()) return { kind: 'gasFeeUpdated' }

  return {
    kind: 'errorToast',
    testId: (await errorToast.getAttribute('data-testid')) ?? '',
    message: await errorToast.innerText()
  }
}

/**
 * Accepts the "Gas fee updated" dialog. Nothing was sent when it shows, so when the updated fee
 * is above the test fee limit it starts the broadcast mock first. Returns the broadcast mode
 * for the next attempt.
 */
const acceptUpdatedGasFee = async (
  signPage: Page,
  broadcastMode: BroadcastMode
): Promise<BroadcastMode> => {
  const updatedFee = await readUsdAmount(
    signPage
      .getByTestId(selectors.transaction.updatedFeeAmountText)
      .getByTestId(selectors.transaction.feeAmountUsdText),
    'the updated fee'
  )
  let nextBroadcastMode = broadcastMode

  if (broadcastMode === 'real' && updatedFee > MAX_TEST_FEE_USD) {
    await startBroadcastMock(
      signPage.context(),
      `The fee rose to $${updatedFee} while signing, above the $${MAX_TEST_FEE_USD} limit`
    )
    nextBroadcastMode = 'mocked'
  }

  await signPage.getByTestId(selectors.transaction.dualChoiceModalAcceptButton).click()
  // The dialog stays visible while it closes, and would read as a second fee update
  await expect(
    signPage.getByTestId(selectors.transaction.previousFeeAmountText).filter({ visible: true })
  ).toHaveCount(0)
  return nextBroadcastMode
}

export class BasePage {
  page: Page

  context: BrowserContext

  serviceWorker: Worker

  private _reqListener?: (r: PWRequest) => void

  private _monitorInstalled = false

  collectedRequests: string[] = []

  private collectedRequestEntries: Array<{
    url: string
    postData: string | null
    headers: Record<string, string>
  }> = []

  constructor({ page, context, serviceWorker }: BootstrapContext) {
    this.page = page
    this.context = context
    this.serviceWorker = serviceWorker
  }

  /** The address of the selected account, as the wallet saved it, or undefined when none is. */
  async getSelectedAccount(): Promise<string | undefined> {
    const { selectedAccount } = await this.serviceWorker.evaluate(() =>
      chrome.storage.local.get('selectedAccount')
    )

    return selectedAccount
  }

  async navigateToURL(url: string) {
    await this.page.goto(`${url}`)
  }

  async click(selector: string, index?: number): Promise<void> {
    await this.page
      .getByTestId(selector)
      .nth(index ?? 0)
      .click()
  }

  /** Waits until no sheet is open or still closing. */
  async waitForSheetsClosed() {
    // A sheet keeps its test ID until its close animation ends, and while it is there a search
    // or a click goes to the closing sheet instead of the next one
    await expect(this.page.getByTestId(selectors.bottomSheet)).toHaveCount(0)
  }

  /**
   * Opens a token dropdown and waits for its search field. A click on a dropdown that is still
   * disabled is ignored without a sign, so it clicks again until the sheet opens.
   */
  async openTokenMenu(menuSelector: string = selectors.tokensSelect) {
    // The dropdown trigger can still be disabled right after a preceding step (e.g. switching
    // networks reloads the token list), so a click that lands during that window is silently
    // ignored by the app and the menu never opens. We retry the click, but only while the
    // BottomSheet isn't attached yet: toggleMenu (useSelect.ts) flips isMenuOpen on every call,
    // so clicking again once it's already open/opening would close it right back. The
    // BottomSheet only carries testID="bottom-sheet" while isOpen is true (BottomSheet.tsx),
    // so "attached" mirrors that state directly, safe to use as the click-guard even before any
    // animation finishes.
    const bottomSheet = this.page.getByTestId(selectors.bottomSheet)
    const searchInput = this.page.getByTestId(selectors.searchInput).first()

    await this.waitForSheetsClosed()
    await expect(async () => {
      if ((await bottomSheet.count()) === 0) await this.click(menuSelector)
      await expect(searchInput).toBeVisible({ timeout: MENU_OPEN_ATTEMPT_TIMEOUT_MS })
    }).toPass({ timeout: MENU_OPEN_TIMEOUT_MS })
  }

  async clickOnMenuToken(token: Token, menuSelector: string = selectors.tokensSelect) {
    await this.openTokenMenu(menuSelector)

    // If the token is outside the viewport, we ensure it becomes visible by searching for its symbol
    await this.page.getByTestId(selectors.searchInput).first().fill(token.symbol)

    // Ensure we click the token inside the BottomSheet,
    // not the one rendered as the default in the Select menu.
    const tokenLocator = this.page
      .getByTestId(selectors.bottomSheet)
      .getByTestId(`option-${token.address}.${token.chainId}`)
    await tokenLocator.click()
  }

  /** Picks the fee option on a sign screen, by default the one in the current page. */
  async selectFeeToken(
    paidByAddress: string,
    token: Token,
    onGasTank?: boolean,
    signPage: Page = this.page
  ) {
    const feeSelect = signPage.getByTestId(selectors.transaction.feeTokensSelectDropdown).first()
    await feeSelect.click()

    // If the token is outside the viewport, we ensure it becomes visible by searching for its symbol
    await signPage.getByTestId(selectors.searchInput).first().fill(token.symbol)

    const paidBy = paidByAddress
    const tokenAddress = token.address
    const tokenSymbol = token.symbol.toLowerCase()
    const gasTank = onGasTank ? 'gasTank' : ''

    // Ensure we click the token inside the SelectMenu,
    // not the one rendered as the default value.
    const selectMenu = signPage.getByTestId('select-menu')
    const optionTestId = `option-${paidBy + tokenAddress + tokenSymbol + gasTank}`
    await selectMenu.getByTestId(optionTestId).click()
    // The pick is done once the menu is gone and the select shows the picked option
    await expect(selectMenu).toBeHidden()
    await expect(feeSelect.getByTestId(optionTestId)).toBeVisible()
  }

  /**
   * Switches the amount field of a Send or Top Up form to dollars, and waits for the dollar sign
   * next to the field. The app replaces the field's value once the switch reaches it, so an amount
   * typed before that is lost.
   */
  async switchAmountFieldToDollars() {
    await this.page.getByTestId(selectors.flipIcon).click()
    await expect(this.page.getByTestId(selectors.transaction.amountFieldDollarSign)).toBeVisible()
  }

  async clearFieldInput(selector: string): Promise<void> {
    await this.page.getByTestId(selector).fill('')
  }

  async getText(selector: string, options?: { index?: number }): Promise<string> {
    const index = options?.index ?? 0
    return this.page.getByTestId(selector).nth(index).innerText()
  }

  async entertext(selector: string, text: string, index?: number): Promise<void> {
    await this.page
      .getByTestId(selector)
      .nth(index ?? 0)
      .fill(text)
  }

  async getValue(selector: string): Promise<string> {
    return this.page.getByTestId(selector).inputValue()
  }

  async handleNewPage(locator: Locator, page: Page = this.page): Promise<Page> {
    const context = page.context()

    // wait for locator before click
    await locator.waitFor({ state: 'visible', timeout: 100000 })
    await expect(locator).toBeEnabled()

    // setup listener for new page event
    const newPagePromise = context.waitForEvent('page', { timeout: 15000 })

    // initiate new page event
    await locator.click({ timeout: 5000 })

    // Wait for the newly opened page to be available
    const actionWindowPage = await newPagePromise

    // wait for new page to load
    await actionWindowPage.waitForLoadState('domcontentloaded')
    return actionWindowPage
  }

  /**
   * Closes the extension's own onboarding tab, which it opens from
   * chrome.runtime.onInstalled couple of seconds after browser launch. Only touches
   * tab.html pages, so action/sign windows are never affected.
   *
   * Note: call it in tests that break on the duplicate UI instance e.g. Trezor test
   */
  async closeDuplicateExtensionTabs(timeout = 5000): Promise<void> {
    const context = this.page.context()
    const deadline = Date.now() + timeout

    while (Date.now() < deadline) {
      const strays = context
        .pages()
        .filter((p) => p !== this.page && !p.isClosed() && p.url().includes('tab.html'))

      if (strays.length) {
        await Promise.all(strays.map((p) => p.close().catch(() => {})))
        return
      }

      await new Promise((res) => setTimeout(res, STRAY_TAB_POLL_INTERVAL_MS))
    }
  }

  async pause() {
    await this.page.pause()
  }

  // assertion methods
  async checkUrl(url: string) {
    await expect(this.page).toHaveURL((currentUrl) => currentUrl.href.includes(url), {
      timeout: 3000
    })
  }

  async expectElementVisible(selector: string) {
    await expect(this.page.getByTestId(selector)).toBeVisible({ timeout: 15000 })
  }

  async expectButtonEnabled(selector: string) {
    const locator = this.page.getByTestId(selector)
    await expect(locator).not.toHaveAttribute('aria-disabled', 'true', { timeout: 10000 })
  }

  async expectButtonDisabled(selector: string) {
    const locator = this.page.getByTestId(selector)
    await expect(locator).toHaveAttribute('aria-disabled', 'true', { timeout: 10000 })
  }

  async compareText(
    selector: string,
    text: string,
    options?: { index?: number; timeout?: number }
  ) {
    const { index = 0, timeout = 30000 } = options ?? {}
    await expect(this.page.getByTestId(selector).nth(index ?? 0)).toContainText(text, {
      timeout
    })
  }

  async isVisible(selector: string, index?: number): Promise<boolean> {
    return this.page
      .getByTestId(selector)
      .nth(index ?? 0)
      .isVisible()
  }

  async expectElementNotVisible(selector: string): Promise<void> {
    await expect(this.page.getByTestId(selector)).not.toBeVisible()
  }

  async monitorRequests() {
    if (this._monitorInstalled) return
    this._reqListener = (request: PWRequest) => {
      const url = request.url()
      if (!url.startsWith('http')) return
      // OPTIONS preflights never carry a payload and only duplicate the real
      // request, so they are irrelevant to both surfaces below.
      if (request.method() === 'OPTIONS') return

      const resourceType = request.resourceType()

      // Two intentionally different capture surfaces:
      //
      // 1. Content scan (collectedRequestEntries) — captures EVERY http(s)
      //    request regardless of resourceType. A secret can leak through more
      //    than just fetch/xhr: navigator.sendBeacon (resourceType "ping"), a
      //    tracking pixel ("image"), or EventSource/SSE ("eventsource") would
      //    otherwise bypass the content check entirely. The leak detector is an
      //    exact-match search for the secret, so widening this surface adds zero
      //    false positives — only more coverage, which is exactly what we want.
      //    (WebSocket frames are NOT delivered through the "request" event and
      //    would need a separate page.on("websocket") listener — out of scope here.)
      //
      // 2. Domain check (collectedRequests) — stays narrow to fetch/xhr on
      //    purpose. categorizeRequests() flags requests to unknown domains, and
      //    legitimate images/fonts/CDN assets routinely hit "unknown" domains;
      //    feeding those in would make the uncategorized-domain assertion flaky.
      const postData = request.postData()
      const headers = request.headers()
      this.collectedRequestEntries.push({ url, postData, headers })

      if (resourceType === 'fetch' || resourceType === 'xhr') {
        this.collectedRequests.push(url)
      }
    }
    this.context.on('request', this._reqListener)
    this._monitorInstalled = true
  }

  stopMonitorRequests() {
    if (this._monitorInstalled && this._reqListener) {
      this.context.off('request', this._reqListener)
      this._monitorInstalled = false
    }

    this.collectedRequests = []
    this.collectedRequestEntries = []
  }

  getRequestsWithBodies(): Array<{
    url: string
    postData: string | null
    headers: Record<string, string>
  }> {
    return [...this.collectedRequestEntries]
  }

  getCategorizedRequests() {
    return categorizeRequests(this.collectedRequests)
  }

  // approve the high impact modal if appears
  async handlePriceWarningModals() {
    const isHighPrice = await this.page
      .waitForSelector(selectors.highPriceImpactSab, { timeout: 1000 })
      .catch((): null => null)

    const isHighSlippage = await this.page
      .waitForSelector(selectors.highSlippageModal, { timeout: 1000 })
      .catch((): null => null)

    if (isHighPrice || isHighSlippage) {
      // TODO: change the checkbox selector once it has an ID
      await this.click(selectors.continueAnywayCheckboxSaB)
      await this.page.getByTestId(selectors.transaction.dualChoiceModalAcceptButton).click()
    }
  }

  /**
   * Starts the broadcast mock in this page's browser context, so the app's next broadcasts are
   * answered without reaching a chain until the test ends. See `startBroadcastMock` for the
   * covered broadcast paths. The reason is reported with the test.
   */
  async mockBroadcast(reason: string): Promise<void> {
    await startBroadcastMock(this.context, reason)
  }

  /** Selects the slow fee speed on a sign screen and waits until the shown fee is the slow one. */
  async selectSlowFeeSpeed(signPage: Page) {
    const feeSpeedSelect = signPage.getByTestId(selectors.transaction.feeSpeedSelectDropdown)

    await feeSpeedSelect.click()
    await signPage.getByTestId(selectors.transaction.feeSpeedSlow).first().click()
    // The speed and its fee come from the same state update, so the fee is read after this
    await expect(feeSpeedSelect.getByTestId(selectors.transaction.feeSpeedSlow)).toBeVisible()
  }

  /** The fee of the selected fee option on a sign screen, in USD. Throws when it cannot be read. */
  async getSelectedFeeUsd(signPage: Page): Promise<number> {
    return readUsdAmount(
      signPage
        .getByTestId(selectors.transaction.feeTokensSelectDropdown)
        .locator(selectors.transaction.feeTokenInDollars)
        .first(),
      'the transaction fee'
    )
  }

  /**
   * Decides how the transaction on a sign screen is sent, right before Sign is pressed. It is
   * mocked when the caller asks for it, when the selected fee is above `MAX_TEST_FEE_USD`, or when
   * an earlier attempt of the test may have sent it already, and then the broadcast mock starts
   * here.
   */
  private async chooseBroadcastMode(
    signPage: Page,
    requestedBroadcastMode: BroadcastMode
  ): Promise<BroadcastMode> {
    const feeUsd = await this.getSelectedFeeUsd(signPage)

    if (feeUsd > MAX_TEST_FEE_USD) {
      await this.mockBroadcast(`The fee $${feeUsd} is above the $${MAX_TEST_FEE_USD} limit`)
      return 'mocked'
    }

    if (requestedBroadcastMode === 'mocked') {
      await this.mockBroadcast(`The test never sends a real transaction (fee $${feeUsd})`)
      return 'mocked'
    }

    if (hasEarlierRealBroadcast()) {
      await this.mockBroadcast('An earlier attempt of this test may have sent its transaction')
      return 'mocked'
    }

    return 'real'
  }

  /**
   * Signs on a sign screen and recovers only from errors after which the app confirms that
   * nothing was sent. It retries a failed estimation, signs again after a known broadcast
   * error and accepts a "Gas fee updated" dialog. An error toast that leads to no result fails
   * the test, as the transaction may already be sent, and an error about another pending
   * transaction of the account says so in the failure. Before each press it retries a failed
   * estimation and checks the fee limit, so the broadcast is mocked from then on when the fee
   * rose above it. Throws when it is asked to send a real transaction from a test without the
   * `@tx` tag. Returns how the transaction was sent.
   */
  async signTransaction({
    signPage,
    signButton,
    successLocator,
    holdToSign = false,
    broadcastMode = 'mocked',
    beforeSignClick,
    afterSignClick
  }: {
    signPage: Page
    signButton: Locator
    /** Shows once the transaction is sent, e.g. the progress text or the signed step */
    successLocator: Locator
    /** Holds the button instead of clicking it, for the hold-to-sign variant */
    holdToSign?: boolean
    /** 'real' sends a real transaction, only in `@tx` tests. 'mocked' answers the broadcast without reaching a chain, also when the fee is within the limit */
    broadcastMode?: BroadcastMode
    /** Runs before every click on Sign and every accepted fee update, e.g. to clear what a hardware device showed before */
    beforeSignClick?: () => Promise<void>
    /** Runs after every click on Sign and every accepted fee update, e.g. to sign on a hardware device */
    afterSignClick?: () => Promise<void>
  }): Promise<BroadcastMode> {
    if (broadcastMode === 'real' && !test.info().tags.includes(mainConstants.txTestTag)) {
      throw new Error(
        `Real transactions are only sent from ${mainConstants.txTestTag} tests, which run in a queued CI job. Tag the test with ${mainConstants.txTestTag} or sign with a mocked broadcast.`
      )
    }

    let currentBroadcastMode = broadcastMode

    // Toasts shown before signing have nothing to do with this transaction
    const handledToastTestIds = await getShownErrorToastTestIds(signPage)

    const sign = async () => {
      if (currentBroadcastMode === 'real') await waitForMockedNoncesToSettle(signPage.context())
      // The fee is read only after a failed estimation was retried, and again on every attempt as it can change
      await retryFailedEstimation(signPage, signButton)
      currentBroadcastMode = await this.chooseBroadcastMode(signPage, currentBroadcastMode)
      // The app can estimate again while the steps above wait, and ignores a click until it is done
      await expectSignButtonReady(signButton)

      await beforeSignClick?.()
      // Recorded right before the press, so an attempt that failed earlier sent nothing and its
      // retry may still send for real
      if (currentBroadcastMode === 'real') recordRealBroadcast()
      await pressSignButton(signPage, signButton, holdToSign)
      await afterSignClick?.()
    }

    // Any controller can show an error toast, so one with no known meaning only fails the test
    // when signing shows no result after it
    const unknownErrorTexts: string[] = []
    const waitForOutcomeAfterUnknownErrors = async () => {
      try {
        return await waitForSignOutcome(signPage, successLocator, handledToastTestIds)
      } catch (error) {
        if (!unknownErrorTexts.length) throw error

        throw new Error(
          `Signing failed with an error that may have sent the transaction: ${unknownErrorTexts.join('; ')}`,
          { cause: error }
        )
      }
    }

    await sign()

    for (let attempt = 1; ; ) {
      const outcome = await waitForOutcomeAfterUnknownErrors()

      if (outcome.kind === 'sent') {
        if (currentBroadcastMode === 'mocked') expectBroadcastMocked(signPage.context())
        return currentBroadcastMode
      }

      const isGasFeeUpdated = outcome.kind === 'gasFeeUpdated'
      const errorText = isGasFeeUpdated ? 'Gas fee updated' : outcome.message

      if (PENDING_TRANSACTION_ERRORS.some((m) => errorText.includes(m))) {
        throw new Error(
          `Another transaction from this account was pending, probably from a run of another branch, the Mobilewright workflow or a local test: ${errorText}`
        )
      }

      if (outcome.kind === 'errorToast') handledToastTestIds.push(outcome.testId)

      if (!isGasFeeUpdated && !RETRYABLE_BROADCAST_ERRORS.some((m) => errorText.includes(m))) {
        console.warn(`⚠️ Error toast while signing, waiting for the result: ${errorText}`)
        unknownErrorTexts.push(errorText)

        if (unknownErrorTexts.length >= MAX_UNKNOWN_ERROR_TOASTS) {
          throw new Error(
            `Signing failed with ${MAX_UNKNOWN_ERROR_TOASTS} errors that may have sent the transaction: ${unknownErrorTexts.join('; ')}`
          )
        }

        continue
      }

      if (attempt === MAX_SIGN_ATTEMPTS) {
        throw new Error(`Signing failed after ${MAX_SIGN_ATTEMPTS} attempts: ${errorText}`)
      }

      console.warn(
        `⚠️ Sign attempt ${attempt}/${MAX_SIGN_ATTEMPTS} failed and nothing was sent: ${errorText}`
      )

      attempt += 1
      if (isGasFeeUpdated) {
        await beforeSignClick?.()
        currentBroadcastMode = await acceptUpdatedGasFee(signPage, currentBroadcastMode)
        await afterSignClick?.()
      } else {
        await signPage.waitForTimeout(BROADCAST_RETRY_DELAY_MS)
        await sign()
      }
    }
  }

  /**
   * Presses Sign while the node or the bundler refuses the transaction, and checks that the user
   * sees `errorText` and can sign again. The broadcast mock has to run already, see `mockBroadcast`.
   */
  async expectRefusedBroadcast({
    signPage,
    signButton,
    failure,
    errorText
  }: {
    signPage: Page
    signButton: Locator
    failure: JsonRpcFailure
    errorText: string
  }) {
    await retryFailedEstimation(signPage, signButton)
    await expectSignButtonReady(signButton)

    // Every attempt is refused, as the app repeats a refused transaction of a Basic Account by itself
    const stopFailing = failJsonRpcCalls(signPage.context(), failure)
    const earlierToastTestIds = await getShownErrorToastTestIds(signPage)
    await pressSignButton(signPage, signButton, false)
    await expect(getNewErrorToast(signPage, earlierToastTestIds)).toContainText(errorText)
    stopFailing()

    await expectSignButtonReady(signButton)
  }

  /**
   * Waits until the transaction on a benzin screen (the request window after signing, or the
   * explorer) is mined successfully, so the next test does not meet a pending nonce. Pass how the
   * transaction was sent. When the URL has the transaction hash it polls the chain for the
   * receipt. A user operation sent through a bundler has only its own hash at first, so then it
   * waits for the screen to show the transaction as confirmed. A mocked transaction is never on a
   * chain, so it waits for the screen too.
   */
  async waitForTransactionToLand(benzinPage: Page, broadcastMode: BroadcastMode): Promise<void> {
    await expect(benzinPage.getByTestId(selectors.transaction.explorer.txnSignedStep)).toBeVisible()

    const params = getBenzinUrlParams(benzinPage.url())
    const chainId = params.get('chainId')
    const txnId = params.get('txnId')

    if (broadcastMode === 'real' && chainId && txnId) {
      await waitForSuccessfulReceipt(chainId, txnId)
      return
    }

    await expect(benzinPage.getByTestId(selectors.txnConfirmed)).toBeVisible({
      timeout: TRANSACTION_LANDING_TIMEOUT_MS
    })
  }
}
