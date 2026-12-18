// The user has this long to answer before the request to the device fails
const ANSWER_TIMEOUT_MS = 5 * 60 * 1000

const CANCEL_MESSAGE = 'Entering the passphrase was cancelled.'

/** The `> ui` message that shows or hides the passphrase sheet on the open Ambire pages */
export const AMBIRE_ICE_PASSPHRASE_PROMPT = 'ambireIcePassphrasePrompt'

/** How the passphrase of a new session is given: typed in Ambire, or on the device */
export type AmbireIcePassphraseAnswer = { passphrase: string } | { onDevice: true }

/** The open Ambire pages, where the background asks for the passphrase */
export type AmbireIcePassphraseUi = {
  /** Whether any Ambire page is open to ask on */
  isOpen: () => boolean
  /** Shows or hides the passphrase sheet on every open Ambire page */
  setIsPromptShown: (isShown: boolean) => void
}

let pending: {
  resolve: (answer: AmbireIcePassphraseAnswer) => void
  reject: (error: Error) => void
} | null = null

/**
 * Asks for the passphrase of a new session on an Ambire Ice with passphrase protection on.
 * The background can't show anything itself, so the open Ambire pages show a sheet and the
 * answer comes back with the `AMBIRE_ICE_PASSPHRASE_ANSWER` action. One question at a time, a
 * newer one replaces the one before. The passphrase is kept nowhere: it goes to the device
 * with the session request, and the device keeps the session.
 */
export const requestAmbireIcePassphrase = (
  ui: AmbireIcePassphraseUi
): Promise<AmbireIcePassphraseAnswer> => {
  pending?.reject(new Error('A newer request replaced this one.'))

  if (!ui.isOpen()) {
    return Promise.reject(
      new Error('Open Ambire to enter the passphrase of your Ambire Ice, then try again.')
    )
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () =>
        pending?.reject(
          new Error('No passphrase was entered for the Ambire Ice. Sign again to retry.')
        ),
      ANSWER_TIMEOUT_MS
    )
    const settle = () => {
      clearTimeout(timeout)
      pending = null
      ui.setIsPromptShown(false)
    }
    pending = {
      resolve: (answer) => {
        settle()
        resolve(answer)
      },
      reject: (error) => {
        settle()
        reject(error)
      }
    }
    ui.setIsPromptShown(true)
  })
}

/** The answer from the passphrase sheet; `null` when the user cancelled. */
export const answerAmbireIcePassphrase = (answer: AmbireIcePassphraseAnswer | null) => {
  if (!pending) {
    console.warn('Ambire Ice: a passphrase answer came with no request waiting for it')
    return
  }

  if (answer) pending.resolve(answer)
  else pending.reject(new Error(CANCEL_MESSAGE))
}

/** Cancels the request waiting for a passphrase, if any (e.g. the last Ambire page closed). */
export const cancelAmbireIcePassphrase = () => {
  pending?.reject(new Error(CANCEL_MESSAGE))
}
