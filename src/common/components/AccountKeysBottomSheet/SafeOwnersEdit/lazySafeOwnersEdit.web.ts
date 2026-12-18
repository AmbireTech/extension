import { lazy } from 'react'

// Lazy so the Safe owner editing (its form, the owner change progress and their hooks) stays out
// of the bundle that loads with the dashboard: the keys sheet is reachable from the Send and Swap
// fee options through `NoKeysToSignAlert`, but editing the owners is opened only on a tap.
export default lazy(() => import('./SafeOwnersEdit'))
