import { MOBILE_CRITICAL_CONTROLLERS, MOBILE_DEFERRED_CONTROLLERS } from './criticalControllers'

// The flags decide what a screen shows and requests, so the splash screen must not hide before the
// saved flags are in the store.
describe('mobile critical controllers', () => {
  it('waits for FeatureFlagsController before the splash screen hides', () => {
    expect(MOBILE_CRITICAL_CONTROLLERS).toContain('FeatureFlagsController')
  })

  it('does not defer FeatureFlagsController until after the splash screen hides', () => {
    expect(MOBILE_DEFERRED_CONTROLLERS).not.toContain('FeatureFlagsController')
  })
})
