/**
 * Every haptic in the app. Each one keeps a single meaning everywhere:
 * - `success`: something the user waited for landed (a transfer, a signature, a valid scan)
 * - `error`: something the user started failed and shows an error; never for a cancel in the app
 * - `warning`: the user should look before going on, or it ended well but not as planned
 * - `selection`: a choice registered (toggles, tabs, pickers)
 * - `commit`: the user's go-ahead: a completed hold, an accepted risk, signing starting
 * - `tap`: a light acknowledgement of a small action (copy, max, pull to refresh)
 */
export type HapticMoment = 'success' | 'error' | 'warning' | 'selection' | 'commit' | 'tap'
