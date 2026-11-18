import { ControllerStore } from '@common/contexts/controllerStoreContext/controllerStore'
import { createFeatureFlagsWithPendingRead } from '@common/utils/featureFlags.testHarness'
import { serializeControllerForUI } from '@common/utils/serializeControllerForUI'

import { ROUTE_CRITICAL_CONTROLLERS } from './criticalControllers'

// `@common/config/env` reaches into expo to decide `isDev`, which is untransformed ESM
// under jest and irrelevant here - the store only reads it to toggle the cycle check.
jest.mock('@common/config/env', () => ({ isDev: false }))

// The committer resolves through a platform suffix the bundler picks, which jest's resolver has
// no notion of. These are the extension routes, so the store is given the DOM committer.
jest.mock('@common/contexts/controllerStoreContext/ctrlStateCommitter', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@common/contexts/controllerStoreContext/ctrlStateCommitter/ctrlStateCommitter.web')
)

// The flags decide what a screen shows and requests. A state of FeatureFlagsController can reach
// the view before the saved flags load (the view asks for every state it has not received yet),
// and it carries the default flags. No route that paints early may load on it.
describe('web critical controllers', () => {
  let openStores: ControllerStore[] = []

  beforeEach(() => {
    // The store arms a timer that reports a boot taking too long, which outlives the test
    jest.useFakeTimers()
    openStores = []
  })

  afterEach(() => {
    // The event bus is a module singleton, so a store left listening would take the states of
    // the test after it
    openStores.forEach((store) => store.destroy())
    jest.useRealTimers()
  })

  describe.each(Object.entries(ROUTE_CRITICAL_CONTROLLERS))('the %s route', (_route, critical) => {
    it('does not load until the saved feature flags are in the store', async () => {
      const store = new ControllerStore({ onReady: jest.fn(), onReadyToLoadRoutes: jest.fn() })
      openStores.push(store)
      store.init(critical, critical)
      critical
        .filter((ctrlName) => ctrlName !== 'FeatureFlagsController')
        .forEach((ctrlName) => store.update(ctrlName, { isReady: true } as any))
      const { featureFlags, releaseRead } = createFeatureFlagsWithPendingRead({
        tokenPrices: false
      })

      store.update('FeatureFlagsController', serializeControllerForUI(featureFlags) as any)

      expect(store.isReadyToLoadRoutes).toBe(false)

      releaseRead()
      await featureFlags.initialLoadPromise
      store.update('FeatureFlagsController', serializeControllerForUI(featureFlags) as any)

      expect(store.isReadyToLoadRoutes).toBe(true)
      expect(store.getSnapshot('FeatureFlagsController').flags.tokenPrices).toBe(false)
    })
  })
})
