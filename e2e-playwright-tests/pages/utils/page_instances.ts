import BootstrapContext from 'interfaces/bootstrapContext'
import { AccountKeysPage } from 'pages/accountKeysPage'
import { AuthPage } from 'pages/authPage'
import { BasePage } from 'pages/basePage'
import { DappRequestPage } from 'pages/dappRequestPage'
import { DashboardPage } from 'pages/dashboardPage'
import { GasTankPage } from 'pages/gasTankPage'
import { PrivacyPage } from 'pages/privacyPage'
import { RecoveryPhrasesPage } from 'pages/recoveryPhrasesPage'
import { SettingsPage } from 'pages/settingsPage'
import { SignMessagePage } from 'pages/signMessagePage'
import { StabilityPage } from 'pages/stabilityPage'
import { StubDappPage } from 'pages/stubDappPage'
import { SwapAndBridgePage } from 'pages/swapAndBridgePage'
import { TransferPage } from 'pages/transferPage'

import { bootstrap, bootstrapWithStorage, restartExtensionBackground } from '@helpers/bootstrap'
import { BrowserContext } from '@playwright/test'

import { ScamList, ScamListRouteHandler } from '../../utils/scamListMock'

/** What a test can change about how the wallet starts. */
type InitWithStorageOptions = {
  /** Leaves the keystore locked, for tests that unlock it themselves. */
  shouldUnlockManually?: boolean
  /** The scam list the app downloads, or a route handler that answers it. By default it has no scam sites or addresses. */
  scamList?: ScamList | ScamListRouteHandler
}

export class PageManager {
  basePage: BasePage

  auth: AuthPage

  gasTank: GasTankPage

  dashboard: DashboardPage

  privacy: PrivacyPage

  dappRequest: DappRequestPage

  settings: SettingsPage

  signMessage: SignMessagePage

  swapAndBridge: SwapAndBridgePage

  stability: StabilityPage

  stubDapp: StubDappPage

  transfer: TransferPage

  recoveryPhrases: RecoveryPhrasesPage

  accountKeys: AccountKeysPage

  serviceWorker: any

  extensionURL: string

  context: BrowserContext

  private initializePages(bootstrapContext: BootstrapContext): void {
    this.basePage = new BasePage(bootstrapContext)
    this.auth = new AuthPage(bootstrapContext)
    this.settings = new SettingsPage(bootstrapContext)
    this.gasTank = new GasTankPage(bootstrapContext)
    this.signMessage = new SignMessagePage(bootstrapContext)
    this.dashboard = new DashboardPage(bootstrapContext)
    this.privacy = new PrivacyPage(bootstrapContext)
    this.dappRequest = new DappRequestPage(bootstrapContext)
    this.swapAndBridge = new SwapAndBridgePage(bootstrapContext)
    this.transfer = new TransferPage(bootstrapContext)
    this.stability = new StabilityPage(bootstrapContext)
    this.stubDapp = new StubDappPage(bootstrapContext)
    this.recoveryPhrases = new RecoveryPhrasesPage(bootstrapContext)
    this.accountKeys = new AccountKeysPage(bootstrapContext)
  }

  async initWithStorage(param: any, opts?: InitWithStorageOptions): Promise<void> {
    const { page, context, serviceWorker, extensionURL } = await bootstrapWithStorage(
      '',
      param,
      opts?.shouldUnlockManually ?? false,
      opts?.scamList
    )

    this.serviceWorker = serviceWorker
    this.extensionURL = extensionURL
    this.context = context

    const bootstrapContext = { page, context, serviceWorker, extensionURL }

    this.initializePages(bootstrapContext)
  }

  /** Points the page objects at a tab of a session that is already set up and unlocked. */
  initWithSession(bootstrapContext: BootstrapContext): void {
    this.serviceWorker = bootstrapContext.serviceWorker
    this.extensionURL = bootstrapContext.extensionURL
    this.context = bootstrapContext.context

    this.initializePages(bootstrapContext)
  }

  /** Another app next to `stubDapp`, for tests where two apps ask the wallet at once. */
  createStubDapp(): StubDappPage {
    const { page, context } = this.basePage

    return new StubDappPage({
      page,
      context,
      serviceWorker: this.serviceWorker,
      extensionURL: this.extensionURL
    })
  }

  async initWithoutStorage(): Promise<void> {
    const { page, context, serviceWorker, extensionURL } = await bootstrap('')
    // Kept like `initWithStorage` does, for `restartExtension`
    this.serviceWorker = serviceWorker
    this.extensionURL = extensionURL
    this.context = context

    const bootstrapContext = {
      page,
      context,
      serviceWorker,
      extensionURL
    }

    this.initializePages(bootstrapContext)
  }

  /**
   * Restarts the background of the extension and unlocks the wallet again, to check that a
   * setting was saved. Stays in the same tab.
   */
  async restartExtension(): Promise<void> {
    const { page } = this.basePage
    this.serviceWorker = await restartExtensionBackground({
      page,
      context: this.context,
      extensionURL: this.extensionURL
    })

    this.initializePages({
      page,
      context: this.context,
      serviceWorker: this.serviceWorker,
      extensionURL: this.extensionURL
    })
  }
}
