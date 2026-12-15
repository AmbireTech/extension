import { StabilityPage } from 'pages/stabilityPage'

import { test as base } from '@playwright/test'

import { PageManager } from '../pages/utils/page_instances'
import { stopBroadcastMocks } from '../utils/broadcastMock'

type PageFixtures = {
  pages: PageManager
  stabilityPage: StabilityPage
  broadcastMockCleanup: void
}

export const test = base.extend<PageFixtures>({
  pages: async ({}, provide) => {
    const pageManager = new PageManager()

    await provide(pageManager)
  },
  // A mock started by one test must not answer the broadcasts of the next test in a shared context
  broadcastMockCleanup: [
    async ({}, provide) => {
      await provide()
      await stopBroadcastMocks()
    },
    { auto: true }
  ]
})
