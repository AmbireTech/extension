/**
 * @jest-environment node
 */
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import {
  AmbireIcePassphraseUi,
  answerAmbireIcePassphrase,
  cancelAmbireIcePassphrase,
  requestAmbireIcePassphrase
} from './passphrasePrompt'

let isUiOpen = true
const promptStates: boolean[] = []
const ui: AmbireIcePassphraseUi = {
  isOpen: () => isUiOpen,
  setIsPromptShown: (isShown) => {
    promptStates.push(isShown)
  }
}

describe('requestAmbireIcePassphrase', () => {
  beforeEach(() => {
    isUiOpen = true
    promptStates.length = 0
  })

  test('shows the sheet and resolves with the passphrase typed there, then hides it', async () => {
    const answer = requestAmbireIcePassphrase(ui)
    answerAmbireIcePassphrase({ passphrase: 'correct horse' })

    await expect(answer).resolves.toEqual({ passphrase: 'correct horse' })
    expect(promptStates).toEqual([true, false])
  })

  test('resolves with entering on the device', async () => {
    const answer = requestAmbireIcePassphrase(ui)
    answerAmbireIcePassphrase({ onDevice: true })

    await expect(answer).resolves.toEqual({ onDevice: true })
  })

  test('fails when cancelled', async () => {
    const answer = requestAmbireIcePassphrase(ui)
    answerAmbireIcePassphrase(null)

    await expect(answer).rejects.toThrow('Entering the passphrase was cancelled.')
    expect(promptStates).toEqual([true, false])
  })

  test('fails when the last Ambire page closes', async () => {
    const answer = requestAmbireIcePassphrase(ui)
    cancelAmbireIcePassphrase()

    await expect(answer).rejects.toThrow('Entering the passphrase was cancelled.')
  })

  test('fails right away when no Ambire page is open', async () => {
    isUiOpen = false

    await expect(requestAmbireIcePassphrase(ui)).rejects.toThrow('Open Ambire')
    expect(promptStates).toEqual([])
  })

  test('a newer request replaces the one before', async () => {
    const first = requestAmbireIcePassphrase(ui)
    const second = requestAmbireIcePassphrase(ui)
    answerAmbireIcePassphrase({ passphrase: 'second' })

    await expect(first).rejects.toThrow('A newer request replaced this one.')
    await expect(second).resolves.toEqual({ passphrase: 'second' })
  })

  test('an answer with no request waiting changes nothing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    answerAmbireIcePassphrase({ passphrase: 'stray' })

    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})
