import selectors from 'constants/selectors'
import BootstrapContext from 'interfaces/bootstrapContext'
import { StabilityPage } from 'pages/stabilityPage'

import { bootstrapWithStorage, openSessionTab } from '@helpers/bootstrap'
import { expect, test as base } from '@playwright/test'

import { PageManager } from '../pages/utils/page_instances'
import { stopBroadcastMocks } from '../utils/broadcastMock'

type StorageParams = Record<string, unknown>
type Session = Required<BootstrapContext>

type PageFixtures = {
  pages: PageManager
  sharedStorage: StorageParams | undefined
  sharedPages: PageManager
  stabilityPage: StabilityPage
  broadcastMockCleanup: void
}

type WorkerFixtures = {
  sharedSessions: Map<StorageParams, Promise<Session>>
}

const closeSessions = async (sessions: Map<StorageParams, Promise<Session>>) => {
  // A session that failed to start has already failed its test
  const results = await Promise.allSettled(sessions.values())
  sessions.clear()
  await Promise.all(
    results.map((result) => result.status === 'fulfilled' && result.value.context.close())
  )
}

export const test = base.extend<PageFixtures, WorkerFixtures>({
  // The extension of a shared session keeps working in the background, and it slows down the
  // extension that this test starts, so it is closed first. A later shared test starts a new one.
  pages: async ({ sharedSessions }, provide) => {
    await closeSessions(sharedSessions)
    const pageManager = new PageManager()

    await provide(pageManager)
  },
  // The storage of the shared session, set with `test.use({ sharedStorage: saParams })`
  sharedStorage: [undefined, { option: true }],
  // One session per storage in each worker, started by the first test that asks for it.
  // A failed test ends its worker, so the tests after it start from new sessions.
  sharedSessions: [
    async ({}, provide) => {
      const sessions = new Map<StorageParams, Promise<Session>>()

      await provide(sessions)
      await closeSessions(sessions)
    },
    { scope: 'worker' }
  ],
  // Like `pages` after `initWithStorage`, but the extension is set up and unlocked once per worker
  // and every test gets a new tab in it. Use it only for tests that leave no state behind, as the
  // next test sees the wallet's state.
  sharedPages: async ({ sharedStorage, sharedSessions }, provide) => {
    if (!sharedStorage) {
      throw new Error('`sharedPages` needs `test.use({ sharedStorage: <params> })`')
    }

    let session = sharedSessions.get(sharedStorage)
    if (!session) {
      // `bootstrapWithStorage` returns once it clicks Unlock. The session is ready only after the
      // unlock ends, or the next tab would see the unlock screen while it is still loading.
      session = bootstrapWithStorage('', sharedStorage, false, undefined, {
        isShared: true
      }).then(async (startedSession) => {
        await expect(startedSession.page.getByTestId(selectors.accountSelectBtn)).toBeVisible()
        return startedSession
      })
      sharedSessions.set(sharedStorage, session)
    }

    const pageManager = new PageManager()
    pageManager.initWithSession(await openSessionTab(await session))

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
