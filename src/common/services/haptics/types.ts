/**
 * Every haptic in the app. Each one keeps a single meaning everywhere:
 * - `success`: money or a signature landed; only together with a success screen
 * - `error`: something broke that the user started; never for a rejection or cancel
 * - `warning`: the user should look before going on, or it ended well but not as planned
 * - `selection`: a choice registered (toggles, tabs, pickers)
 * - `commit`: the user committed to an action (hold to confirm completed)
 * - `tap`: a light acknowledgement of a small action (copy, max, pull to refresh)
 */
export type HapticMoment = 'success' | 'error' | 'warning' | 'selection' | 'commit' | 'tap'
