import { BrowserContext, Page, Worker } from '@playwright/test'

interface BootstrapContext {
  page: Page
  context: BrowserContext
  serviceWorker?: Worker
  extensionURL?: string
}

export default BootstrapContext
