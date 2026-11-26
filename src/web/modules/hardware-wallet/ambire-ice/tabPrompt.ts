import { browser } from '@web/constants/browserapi'

// The user has this long to answer before the request to the device fails
const ANSWER_TIMEOUT_MS = 5 * 60 * 1000

type TabPromptOptions = {
  /** The extension page that asks, e.g. `tab.html#/ambire-ice-connect?passphrase=true` */
  tabPath: string
  /** What the request fails with when no answer comes in time */
  timeoutMessage: string
  /** What the request fails with when the user cancels (or closes the tab) */
  cancelMessage: string
}

/**
 * A question to the user from the background, which can't show anything itself: opens a tab
 * that asks, and waits for the answer the tab sends back (`answer`). One question at a time,
 * a newer one replaces the one before.
 */
export const createTabPrompt = <Answer>({
  tabPath,
  timeoutMessage,
  cancelMessage
}: TabPromptOptions) => {
  let pending: { resolve: (answer: Answer) => void; reject: (error: Error) => void } | null = null

  const request = async (): Promise<Answer> => {
    pending?.reject(new Error('A newer request replaced this one.'))

    const answer = new Promise<Answer>((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending = null
        reject(new Error(timeoutMessage))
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

    await browser.tabs.create({ url: browser.runtime.getURL(tabPath) })

    return answer
  }

  /** The answer from the tab; `null` when the user cancelled. */
  const answer = (value: Answer | null) => {
    if (!pending) {
      console.warn(`Ambire Ice: an answer from ${tabPath} came with no request waiting for it`)
      return
    }

    const { resolve, reject } = pending
    pending = null
    if (value) resolve(value)
    else reject(new Error(cancelMessage))
  }

  return { request, answer }
}
