/**
 * @jest-environment node
 */
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import { answerAmbireIcePassphrase, requestAmbireIcePassphrase } from './passphrasePrompt'

jest.mock('@common/config/env', () => ({ isDev: false }))
const openedTabs: string[] = []
jest.mock('@web/constants/browserapi', () => ({
  browser: {
    runtime: { getURL: (path: string) => `chrome-extension://ambire/${path}` },
    tabs: {
      create: async ({ url }: { url: string }) => {
        openedTabs.push(url)
      }
    }
  }
}))

describe('requestAmbireIcePassphrase', () => {
  beforeEach(() => {
    openedTabs.length = 0
  })

  test('opens the passphrase tab and resolves with the passphrase typed there', async () => {
    const answer = requestAmbireIcePassphrase()
    await Promise.resolve()
    answerAmbireIcePassphrase({ passphrase: 'correct horse' })

    await expect(answer).resolves.toEqual({ passphrase: 'correct horse' })
    expect(openedTabs).toEqual([
      'chrome-extension://ambire/tab.html#/ambire-ice-connect?passphrase=true'
    ])
  })

  test('resolves with entering on the device', async () => {
    const answer = requestAmbireIcePassphrase()
    await Promise.resolve()
    answerAmbireIcePassphrase({ onDevice: true })

    await expect(answer).resolves.toEqual({ onDevice: true })
  })

  test('fails when cancelled', async () => {
    const answer = requestAmbireIcePassphrase()
    await Promise.resolve()
    answerAmbireIcePassphrase(null)

    await expect(answer).rejects.toThrow('Entering the passphrase was cancelled.')
  })

  test('an answer with no request waiting changes nothing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    answerAmbireIcePassphrase({ passphrase: 'stray' })

    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})
