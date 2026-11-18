// A test harness is not bundled into the UI, and only the real controller shows its state
// before, after and on a failed load of the saved flags
// eslint-disable-next-line @typescript-eslint/no-restricted-imports
import { FeatureFlagsController } from '@ambire-common/controllers/featureFlags/featureFlags'
import type { IStorageController } from '@ambire-common/interfaces/storage'

/**
 * A real `FeatureFlagsController` whose read of the saved flags stays pending until the test
 * calls `releaseRead` (the read returns `savedFlags`) or `failRead` (the read throws).
 * A test that calls `failRead` must await the rejection of `initialLoadPromise`.
 */
export const createFeatureFlagsWithPendingRead = (savedFlags: object = {}) => {
  let releaseRead: () => void = () => {}
  let failRead: (error: Error) => void = () => {}
  const read = new Promise<object>((resolve, reject) => {
    releaseRead = () => resolve(savedFlags)
    failRead = reject
  })

  const storage = {
    get: () => read,
    set: async () => {}
  } as unknown as IStorageController

  return {
    featureFlags: new FeatureFlagsController({}, storage),
    releaseRead: () => releaseRead(),
    failRead: (error: Error) => failRead(error)
  }
}
