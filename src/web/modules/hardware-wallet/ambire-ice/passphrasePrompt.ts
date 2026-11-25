import { WEB_ROUTES } from '@common/modules/router/constants/common'
import { browser } from '@web/constants/browserapi'

/** How the passphrase of a new session is given: typed in Ambire, or on the device */
export type AmbireIcePassphraseAnswer = { passphrase: string } | { onDevice: true }

// The user has this long to answer before the request to the device fails
const ANSWER_TIMEOUT_MS = 5 * 60 * 1000

let pending: {
  resolve: (answer: AmbireIcePassphraseAnswer) => void
  reject: (error: Error) => void
} | null = null

/**
 * Asks for the passphrase of a new session on an Ambire Ice with passphrase protection on.
 * Only a page can ask the user, so the Ice's tab opens in passphrase mode and the answer comes
 * back with the `AMBIRE_ICE_PASSPHRASE_ANSWER` action. The passphrase is kept nowhere: it goes
 * to the device with the session request, and the device keeps the session.
 */
export const requestAmbireIcePassphrase = async (): Promise<AmbireIcePassphraseAnswer> => {
  pending?.reject(new Error('A newer passphrase request replaced this one.'))

  const answer = new Promise<AmbireIcePassphraseAnswer>((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending = null
      reject(new Error('No passphrase was entered for the Ambire Ice. Sign again to retry.'))
    }, ANSWER_TIMEOUT_MS)
    pending = {
      resolve: (value) => {
        clearTimeout(timeout)
        resolve(value)
      },
      reject: (error) => {
        clearTimeout(timeout)
        reject(error)
      }
    }
  })

  await browser.tabs.create({
    url: browser.runtime.getURL(`tab.html#/${WEB_ROUTES.ambireIceConnect}?passphrase=true`)
  })

  return answer
}

/** The answer from the Ice's tab; `null` when the user cancelled. */
export const answerAmbireIcePassphrase = (answer: AmbireIcePassphraseAnswer | null) => {
  if (!pending) {
    console.warn('Ambire Ice: a passphrase answer came with no request waiting for it')
    return
  }

  const { resolve, reject } = pending
  pending = null
  if (answer) resolve(answer)
  else reject(new Error('Entering the passphrase was cancelled.'))
}
