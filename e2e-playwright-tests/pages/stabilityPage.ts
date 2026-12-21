import BootstrapContext from 'interfaces/bootstrapContext'

// import { BrowserContext, Page } from '@playwright/test'
import { baParams, KEYSTORE_PASS } from '../constants/env'
import selectors from '../constants/selectors'
import Token from '../interfaces/token'
import { categorizeRequests } from '../utils/requests'
import { HTTP_STATUS_SERVER_ERROR, mockJsonRoute } from '../utils/routeMock'
import { BasePage } from './basePage'

export class StabilityPage extends BasePage {
  extensionURL: string

  constructor(opts: BootstrapContext) {
    super(opts)
    this.context = opts.context
    this.extensionURL = opts.extensionURL
  }

  collectedRequests: string[] = []

  async unlock() {
    const {
      parsedKeystoreUID: keyStoreUid,
      parsedKeystoreKeys: keystoreKeys,
      parsedKeystoreSecrets: keystoreSecrets
    } = baParams

    await this.serviceWorker.evaluate((params) => chrome.storage.local.set(params), {
      keyStoreUid,
      keystoreKeys,
      keystoreSecrets
    })

    await this.navigateToURL(`${this.extensionURL}/tab.html#/`)
    await this.entertext(selectors.passphraseField, KEYSTORE_PASS)
    await this.click(selectors.buttonUnlock)
  }

  /** Makes every request to `blockedRoute` fail with a server error, then unlocks the wallet. */
  async blockRouteAndUnlock(blockedRoute: string) {
    await mockJsonRoute(this.context, blockedRoute, { error: 'mocked' }, HTTP_STATUS_SERVER_ERROR)

    await this.unlock()
  }

  getDashboardTokenSelector(token: Token) {
    return this.page.getByTestId(selectors.dashboard.tokenBalanceDyn(token.address, token.chainId))
  }

  async monitorRequests() {
    await this.context.route('**/*', async (route, request) => {
      if (request.resourceType() === 'fetch' && request.method() !== 'OPTIONS') {
        this.collectedRequests.push(request.url())
      }
      await route.continue()
    })
  }

  getCategorizedRequests() {
    return categorizeRequests(this.collectedRequests)
  }
}
