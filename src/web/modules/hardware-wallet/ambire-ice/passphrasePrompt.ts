import { WEB_ROUTES } from '@common/modules/router/constants/common'

import { createTabPrompt } from './tabPrompt'

/** How the passphrase of a new session is given: typed in Ambire, or on the device */
export type AmbireIcePassphraseAnswer = { passphrase: string } | { onDevice: true }

const passphrasePrompt = createTabPrompt<AmbireIcePassphraseAnswer>({
  tabPath: `tab.html#/${WEB_ROUTES.ambireIceConnect}?passphrase=true`,
  timeoutMessage: 'No passphrase was entered for the Ambire Ice. Sign again to retry.',
  cancelMessage: 'Entering the passphrase was cancelled.'
})

/**
 * Asks for the passphrase of a new session on an Ambire Ice with passphrase protection on.
 * Only a page can ask the user, so the Ice's tab opens in passphrase mode and the answer comes
 * back with the `AMBIRE_ICE_PASSPHRASE_ANSWER` action. The passphrase is kept nowhere: it goes
 * to the device with the session request, and the device keeps the session.
 */
export const requestAmbireIcePassphrase = passphrasePrompt.request

/** The answer from the Ice's tab; `null` when the user cancelled. */
export const answerAmbireIcePassphrase = passphrasePrompt.answer
