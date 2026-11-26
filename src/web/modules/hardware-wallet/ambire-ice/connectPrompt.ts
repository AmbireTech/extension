import { WEB_ROUTES } from '@common/modules/router/constants/common'

import { createTabPrompt } from './tabPrompt'

/**
 * What the user did in the Ice's connect tab that a signing opened: connected the Ice, or
 * picked to sign with the Trezor the key comes from instead
 */
export type AmbireIceConnectAnswer = 'connected' | 'useTrezor'

const connectPrompt = createTabPrompt<AmbireIceConnectAnswer>({
  tabPath: `tab.html#/${WEB_ROUTES.ambireIceConnect}?isReauthorization=true`,
  timeoutMessage: "The Ambire Ice wasn't connected in time. Sign again to retry.",
  cancelMessage: 'Connecting the Ambire Ice was cancelled.'
})

/**
 * Asks the user to connect the Ambire Ice for a signing. Only a page can ask the browser for
 * a USB device (on a click) and take the pairing code the device shows, so the Ice's tab opens
 * and its answer comes back with the `AMBIRE_ICE_CONNECT_ANSWER` action.
 */
export const requestAmbireIceConnection = connectPrompt.request

/** The answer from the Ice's tab; `null` when the user cancelled. */
export const answerAmbireIceConnection = connectPrompt.answer
