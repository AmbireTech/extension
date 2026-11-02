import { CRITICAL_CONTROLLERS, ROUTE_CRITICAL_CONTROLLERS } from './criticalControllers'

// The flags decide what a screen shows and requests. The background sends the state of a critical
// controller only after it loaded, so a critical FeatureFlagsController keeps every screen from
// painting with the default flags.
describe('web critical controllers', () => {
  it('waits for FeatureFlagsController on every route that paints before all controllers report', () => {
    const routesWithoutFlags = Object.entries(ROUTE_CRITICAL_CONTROLLERS)
      .filter(([, controllers]) => !controllers.includes('FeatureFlagsController'))
      .map(([route]) => route)

    expect(routesWithoutFlags).toEqual([])
  })

  it('pushes the state of FeatureFlagsController to a view that connects', () => {
    expect(CRITICAL_CONTROLLERS).toContain('FeatureFlagsController')
  })
})
