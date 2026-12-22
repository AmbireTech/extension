import { KEYSTORE_PASS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'

import path from 'path'

import { BrowserContext, chromium, expect, Page, Worker } from '@playwright/test'

import { mockScamList, ScamList, ScamListRouteHandler } from '../utils/scamListMock'

// Mirrors the build output resolution of webpack/env.js, so the tests pick up the
// extension even when BUILD_DIR moves the builds outside of the repo.
const buildDir = process.env.BUILD_DIR || path.resolve(__dirname, '../../build')
const extensionPath = path.join(buildDir, process.env.WEBPACK_BUILD_OUTPUT_PATH || 'webkit-prod')
const USER_DATA_DIR = '' // you can set a temp dir if needed
const DEFAULT_SLOW_MO = 10
// How often the extension's service worker is checked again while it starts
const SERVICE_WORKER_POLL_INTERVAL_MS = 100
const PAGE_DEFAULT_TIMEOUT_MS = 120000

// Launching a persistent context ignores `use.headless` from the config, so watching a run
// locally is opted into here instead
const isHeaded = process.env.PLAYWRIGHT_HEADED === 'true'
const slowMoFromEnv = process.env.PLAYWRIGHT_SLOW_MO
  ? Number.parseInt(process.env.PLAYWRIGHT_SLOW_MO, 10)
  : NaN
const slowMo = Number.isFinite(slowMoFromEnv) ? slowMoFromEnv : DEFAULT_SLOW_MO

let currentContext: BrowserContext | null = null

// Storage flags that hide one-time UI announcements (e.g. the CoW Swap card on Swap & Bridge),
// so they don't cover the elements the tests interact with
const DISMISSED_ANNOUNCEMENTS_STORAGE = {
  cowSwapAnnouncementDismissed: true
}

// Disables CoW Swap in Swap & Bridge, while keeping every other swap provider enabled
const SWAP_PROVIDERS_STORAGE = {
  disabledSwapProviderIds: JSON.stringify(['cowswap'])
}

// Test builds turn on Sentry's debug logger, and its lines flood the CI log
const SENTRY_DEBUG_LOG_PREFIX = 'Sentry Logger '

const playwrightArgs = [
  `--disable-extensions-except=${extensionPath}/`,
  `--load-extension=${extensionPath}/`,
  '--disable-features=DialMediaRouteProvider,LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests',
  '--clipboard-write=granted',
  '--clipboard-read=prompt',
  '--detectOpenHandles',
  '--start-maximized',
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--font-render-hinting=none',
  '--ignore-certificate-errors',
  '--window-size=1920,1080',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--disable-software-rasterizer',
  '--disable-accelerated-2d-canvas',
  '--disable-gl-drawing-for-tests',
  '--use-gl=swiftshader',
  '--ip-address-space-overrides=127.0.0.1:0=public'
]

/** Prints the console of the extension's service worker in the test output */
function attachServiceWorkerLogs(serviceWorker: Worker) {
  try {
    serviceWorker.on('console', (msg) => {
      const text = msg.text()
      if (text.startsWith(SENTRY_DEBUG_LOG_PREFIX)) return

      console.log(`[service-worker] ${text}`)
    })
  } catch (err) {
    console.warn('Console logging for service worker not available:', err)
  }
}

/** Unlocks the wallet on its unlock screen, with the extension password of the test wallets */
async function unlockKeystore(page: Page) {
  await page.getByTestId(selectors.passphraseField).fill(KEYSTORE_PASS)
  await page.getByTestId(selectors.buttonUnlock).click()
}

/** Waits for the extension's service worker in `context`, which Chrome may also restart. */
async function waitForServiceWorker(context: BrowserContext): Promise<Worker> {
  for (let i = 0; i < 50; i++) {
    const serviceWorker = context
      .serviceWorkers()
      .find((sw) => sw.url().startsWith('chrome-extension://'))
    if (serviceWorker) return serviceWorker
    await new Promise((res) => setTimeout(res, SERVICE_WORKER_POLL_INTERVAL_MS))
  }

  throw new Error('❌ Extension service worker not found after waiting')
}

/**
 * Launches the persistent context with the extension loaded and waits for the
 * extension's service worker to come up and returns a fresh page.
 *
 * A shared context is closed by its owner (the `sharedSessions` fixture), so launching
 * another context doesn't close it. Launching any context closes the previous non-shared one,
 * which the test that started it leaves open.
 */

async function initBrowser(
  namespace: string,
  { isShared = false }: { isShared?: boolean } = {}
): Promise<{
  page: Page
  extensionURL: string
  serviceWorker: Worker
  context: BrowserContext
}> {
  // Close any previously opened context before creating a new one
  if (currentContext) {
    try {
      await currentContext.close()
    } catch (err) {
      console.warn('Failed to close previous context:', err)
    }
    currentContext = null
  }

  // 1. Launch persistent context with extension
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    channel: 'chromium',
    headless: !isHeaded,
    slowMo,
    ignoreHTTPSErrors: true,
    // As if the user allowed Chrome's local network prompt. Trezor Connect reaches the Trezor
    // Suite desktop app on 127.0.0.1 (`startTrezorSuiteDesktopStub` in the Trezor test), and with
    // the permission denied it fails without trying Trezor Suite Web
    permissions: ['local-network-access'],
    args: playwrightArgs,
    env: process.env.DISPLAY ? { DISPLAY: process.env.DISPLAY } : undefined,
    viewport: null
  })

  if (!isShared) currentContext = context

  if (!context) {
    throw new Error('Failed to create persistent browser context')
  }

  // 2. Wait for service worker to load
  const serviceWorker = await waitForServiceWorker(context)

  const extensionId = serviceWorker.url().split('/')[2]
  const extensionURL = `chrome-extension://${extensionId}`

  // 3. Take over the extension's own tab instead of opening another one
  // const page = await acquireExtensionPage(context, extensionURL)
  const page = await context.newPage()
  page.setDefaultTimeout(PAGE_DEFAULT_TIMEOUT_MS)

  await Promise.all(
    context
      .pages()
      .filter((p) => p !== page && !p.isClosed())
      .map((p) => p.close().catch(() => {}))
  )

  // 4. Attach console logging from service worker; could make debugging easier
  attachServiceWorkerLogs(serviceWorker)

  return { page, extensionURL, serviceWorker, context }
}

// Wait until chrome.storage.local becomes available
async function waitForStorage(serviceWorker: Worker) {
  const maxAttempts = 50

  /* eslint-disable no-await-in-loop */
  for (let i = 0; i < maxAttempts; i++) {
    const isReady = await serviceWorker.evaluate(() => {
      return typeof chrome !== 'undefined' && !!chrome.storage?.local
    })

    if (isReady) {
      return
    }

    await new Promise((res) => {
      setTimeout(res, SERVICE_WORKER_POLL_INTERVAL_MS)
    })
  }
  /* eslint-enable no-await-in-loop */

  throw new Error('❌ chrome.storage.local was never available in service worker')
}

//----------------------------------------------------------------------------------------------
export async function bootstrap(namespace: string) {
  const { page, context, extensionURL, serviceWorker } = await initBrowser(namespace)
  await mockScamList(context)
  await page.goto(`${extensionURL}${mainConstants.urls.getStarted}`, { waitUntil: 'load' })

  await waitForStorage(serviceWorker)

  await serviceWorker.evaluate((params) => chrome.storage.local.set(params), {
    isE2EStorageSet: true,
    ...DISMISSED_ANNOUNCEMENTS_STORAGE,
    ...SWAP_PROVIDERS_STORAGE
  })
  return { page, context, serviceWorker, extensionURL }
}

//----------------------------------------------------------------------------------------------
/**
 * Bootstraps the application with storage settings.
 *
 * @param {string} namespace - The namespace to be used.
 * @param {Object} storageParams - Parameters to configure storage.
 * @param {boolean} [shouldUnlockKeystoreManually=false] - If true, the keystore must be unlocked manually.
 * @param {ScamList | ScamListRouteHandler} [scamList] - The scam list the app downloads, or a route handler that answers it. By default it has no scam sites or addresses.
 * @param {Object} [options.isShared=false] - If true, the context is shared by many tests and its owner closes it.
 *
 * @returns {Promise<void>} - A promise that resolves once the operation completes.
 */
export async function bootstrapWithStorage(
  namespace: string,
  storageParams: Record<string, unknown>,
  shouldUnlockKeystoreManually = false,
  scamList?: ScamList | ScamListRouteHandler,
  { isShared = false }: { isShared?: boolean } = {}
) {
  // Initialize browser and page using bootstrap
  const { page, extensionURL, serviceWorker, context } = await initBrowser(namespace, { isShared })

  // The wallet downloads the scam list only after the test storage is written, so the route must
  // exist first
  await mockScamList(context, scamList)

  const {
    parsedKeystoreAccounts: accounts,
    parsedLearnedAssets: learnedAssets,
    envSelectedAccount: selectedAccount,
    parsedKeystoreUID: keyStoreUid,
    parsedKeystoreKeys: keystoreKeys,
    parsedKeystoreSecrets: keystoreSecrets,
    parsedKeystoreSeeds: keystoreSeeds,
    ...rest
  } = storageParams

  const storageParamsMapped = {
    accounts,
    learnedAssets,
    selectedAccount,
    isE2EStorageSet: true,
    isSetupComplete: 'true',
    ...DISMISSED_ANNOUNCEMENTS_STORAGE,
    ...SWAP_PROVIDERS_STORAGE,
    ...(!shouldUnlockKeystoreManually && {
      keyStoreUid,
      keystoreKeys,
      keystoreSecrets
    }),
    ...rest
  }

  await waitForStorage(serviceWorker)

  await serviceWorker.evaluate((params) => chrome.storage.local.set(params), storageParamsMapped)

  /**
   * If something goes wrong with any of the functions below, e.g., `typeSeedPhrase`,
   * this `bootstrapWithStorage` won't return the expected object (browser, recorder, etc.),
   * and the CI will hang for a long time as the recorder won't be stopped in the `afterEach` block and will continue recording.
   */
  if (!shouldUnlockKeystoreManually) {
    try {
      // Navigate to a specific URL if necessary
      await page.goto(`${extensionURL}/tab.html#/`, { waitUntil: 'load' }) // removed '/keystore-unlock' because of wrong redirection to /keystore-setup

      await unlockKeystore(page)
    } catch (error) {
      throw new Error(`Failed to unlock the keystore after setting the storage: ${error.message}`, {
        cause: error
      })
    }
  }

  return { page, context, serviceWorker, extensionURL }
}

//----------------------------------------------------------------------------------------------
/**
 * Restarts the background of the extension, as Chrome does when it suspends the service worker,
 * or after a browser restart. The background starts again from what the wallet saved, so a
 * setting that was never saved is lost, and the wallet is locked. Opens the wallet in the tab of
 * `page` and unlocks it. Returns the new service worker.
 *
 * `chrome.runtime.reload()` can't do this here: Chrome turns off an extension loaded with
 * `--load-extension` instead of reloading it.
 */
export async function restartExtensionBackground({
  page,
  context,
  extensionURL
}: {
  page: Page
  context: BrowserContext
  extensionURL: string
}): Promise<Worker> {
  const cdpSession = await context.newCDPSession(page)
  const { targetInfos } = await cdpSession.send('Target.getTargets')
  const serviceWorkerTarget = targetInfos.find(
    ({ type, url }) => type === 'service_worker' && url.startsWith(extensionURL)
  )
  if (!serviceWorkerTarget) throw new Error('The service worker of the extension is not running')

  await cdpSession.send('Target.closeTarget', { targetId: serviceWorkerTarget.targetId })
  await cdpSession.detach()

  // The tab reloads itself once its background is gone, and says why until the user closes it.
  // A toast closes when it is pressed
  const restartToast = page
    .getByTestId(/^info-/)
    .filter({ hasText: 'Page was restarted because the browser put Ambire to sleep' })
  await restartToast.click()
  await expect(restartToast).toBeHidden()
  // Only a background that started again is locked, so this also proves the restart
  await unlockKeystore(page)

  const restartedServiceWorker = context
    .serviceWorkers()
    .find((worker) => worker.url().startsWith(extensionURL))
  if (!restartedServiceWorker) throw new Error('The service worker of the extension did not start')
  attachServiceWorkerLogs(restartedServiceWorker)

  return restartedServiceWorker
}

//----------------------------------------------------------------------------------------------
/**
 * Opens a new tab on the dashboard of a session that `bootstrapWithStorage` set up, and closes
 * the tabs and windows that the previous test left open. The wallet's state stays as it was.
 */
export async function openSessionTab({
  context,
  extensionURL
}: {
  context: BrowserContext
  extensionURL: string
}) {
  const serviceWorker = await waitForServiceWorker(context)

  const page = await context.newPage()
  page.setDefaultTimeout(120000)

  await Promise.all(
    context
      .pages()
      .filter((p) => p !== page && !p.isClosed())
      .map((p) => p.close())
  )

  await page.goto(`${extensionURL}/tab.html#/`, { waitUntil: 'load' })

  // The open tab of the previous test keeps the background alive, so the wallet must still be
  // unlocked. A locked wallet here is a bug that users would hit too.
  await expect(
    page.getByTestId(selectors.accountSelectBtn),
    'The wallet should stay unlocked between the tests that share it'
  ).toBeVisible()

  return { page, context, serviceWorker, extensionURL }
}
