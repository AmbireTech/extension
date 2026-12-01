import { ControllerStore } from '@common/contexts/controllerStoreContext/controllerStore'
import { installFrameStub } from '@common/contexts/controllerStoreContext/frameStub.testHarness'
import { createFeatureFlagsWithPendingRead } from '@common/utils/featureFlags.testHarness'
import { serializeControllerForUI } from '@common/utils/serializeControllerForUI'

import { MOBILE_CRITICAL_CONTROLLERS, MOBILE_DEFERRED_CONTROLLERS } from './criticalControllers'

// `@common/config/env` reaches into expo to decide `isDev`, which is untransformed ESM
// under jest and irrelevant here - the store only reads it to toggle the cycle check.
jest.mock('@common/config/env', () => ({ isDev: false }))

// The committer resolves through a platform suffix the bundler picks, which jest's resolver has
// no notion of. This is the mobile splash, so the store is given the React Native committer.
jest.mock('@common/contexts/controllerStoreContext/ctrlStateCommitter', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@common/contexts/controllerStoreContext/ctrlStateCommitter/ctrlStateCommitter.native')
)

// The flags decide what a screen shows and requests, so the splash screen must not hide before the
// saved flags are in the store. `INIT_ALL_CONTROLLERS` sends a state of every controller as soon
// as the controllers are built, which is before the saved flags load, so it carries the defaults.
describe('mobile critical controllers', () => {
  let store: ControllerStore
  let frames: ReturnType<typeof installFrameStub>

  beforeEach(() => {
    // The store arms a timer that reports a boot taking too long, which outlives the test
    jest.useFakeTimers()
    frames = installFrameStub()
  })

  afterEach(() => {
    // The event bus is a module singleton, so a store left listening would take the states of
    // the test after it
    store?.destroy()
    jest.useRealTimers()
  })

  it('does not hide the splash screen until the saved feature flags are in the store', async () => {
    store = new ControllerStore({ onReady: jest.fn(), onReadyToLoadRoutes: jest.fn() })
    store.init(
      [...MOBILE_CRITICAL_CONTROLLERS, ...MOBILE_DEFERRED_CONTROLLERS],
      MOBILE_CRITICAL_CONTROLLERS,
      undefined,
      MOBILE_DEFERRED_CONTROLLERS
    )
    MOBILE_CRITICAL_CONTROLLERS.filter((ctrlName) => ctrlName !== 'FeatureFlagsController').forEach(
      (ctrlName) => store.update(ctrlName, { isReady: true } as any)
    )
    const { featureFlags, releaseRead } = createFeatureFlagsWithPendingRead({ tokenPrices: false })

    store.update('FeatureFlagsController', serializeControllerForUI(featureFlags) as any)
    frames.runFrame()

    expect(store.isReadyToLoadRoutes).toBe(false)

    releaseRead()
    await featureFlags.initialLoadPromise
    store.update('FeatureFlagsController', serializeControllerForUI(featureFlags) as any)
    frames.runFrame()

    expect(store.isReadyToLoadRoutes).toBe(true)
    expect(store.getSnapshot('FeatureFlagsController').flags.tokenPrices).toBe(false)
  })

  // A deferred controller is not waited for before the splash hides
  it('does not defer FeatureFlagsController until after the splash screen hides', () => {
    expect(MOBILE_DEFERRED_CONTROLLERS).not.toContain('FeatureFlagsController')
  })
})
