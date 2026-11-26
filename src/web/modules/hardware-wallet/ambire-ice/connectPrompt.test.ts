/**
 * @jest-environment node
 */
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

import { answerAmbireIceConnection, requestAmbireIceConnection } from './connectPrompt'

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

describe('requestAmbireIceConnection', () => {
  beforeEach(() => {
    openedTabs.length = 0
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test.each(['connected', 'useTrezor'] as const)(
    'opens the connect tab and resolves with %s',
    async (choice) => {
      const answer = requestAmbireIceConnection()
      await Promise.resolve()
      answerAmbireIceConnection(choice)

      await expect(answer).resolves.toBe(choice)
      expect(openedTabs).toEqual([
        'chrome-extension://ambire/tab.html#/ambire-ice-connect?isReauthorization=true'
      ])
    }
  )

  test('fails when cancelled (or the tab is closed)', async () => {
    const answer = requestAmbireIceConnection()
    await Promise.resolve()
    answerAmbireIceConnection(null)

    await expect(answer).rejects.toThrow('Connecting the Ambire Ice was cancelled.')
  })

  test('fails when nobody answers in time', async () => {
    jest.useFakeTimers()
    const answer = requestAmbireIceConnection()
    const assertion = expect(answer).rejects.toThrow("The Ambire Ice wasn't connected in time.")
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000)

    await assertion
  })

  test('a newer request fails the one it replaces', async () => {
    const first = requestAmbireIceConnection()
    await Promise.resolve()
    const second = requestAmbireIceConnection()
    await Promise.resolve()
    answerAmbireIceConnection('connected')

    await expect(first).rejects.toThrow('A newer request replaced this one.')
    await expect(second).resolves.toBe('connected')
  })
})
