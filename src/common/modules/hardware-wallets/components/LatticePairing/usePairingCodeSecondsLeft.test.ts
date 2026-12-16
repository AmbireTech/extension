import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'

import usePairingCodeSecondsLeft from './usePairingCodeSecondsLeft'

// Lets `act` flush the updates the timers make
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// `latticePairing`, which has the code's lifetime, reads the platform
jest.mock('@common/config/env', () => ({ isMobile: false }))

const START = 1_700_000_000_000

/** Renders the hook for `codeShownAt`. `showCode` renders it again for another code */
const renderCountdown = (codeShownAt: number | null) => {
  let secondsLeft: number | undefined
  const Probe = ({ shownAt }: { shownAt: number | null }) => {
    secondsLeft = usePairingCodeSecondsLeft(shownAt)
    return null
  }
  let renderer: TestRenderer.ReactTestRenderer | undefined
  act(() => {
    renderer = TestRenderer.create(React.createElement(Probe, { shownAt: codeShownAt }))
  })
  return {
    secondsLeft: () => secondsLeft,
    showCode: (shownAt: number | null) =>
      act(() => {
        renderer!.update(React.createElement(Probe, { shownAt }))
      }),
    leave: () =>
      act(() => {
        renderer!.unmount()
      })
  }
}

/** Moves the time on by `ms`, running the timers due meanwhile */
const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms)
  })

describe('usePairingCodeSecondsLeft', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(START)
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test('is 0 without a code, and sets no timer', () => {
    const countdown = renderCountdown(null)

    expect(countdown.secondsLeft()).toBe(0)
    expect(jest.getTimerCount()).toBe(0)
    countdown.leave()
  })

  test('counts down from the lifetime of a code shown now', () => {
    const countdown = renderCountdown(START)
    expect(countdown.secondsLeft()).toBe(60)

    wait(1000)
    expect(countdown.secondsLeft()).toBe(59)
    wait(29_000)
    expect(countdown.secondsLeft()).toBe(30)
    countdown.leave()
  })

  test('counts from the time left of a code shown earlier', () => {
    jest.setSystemTime(START + 20_000)
    const countdown = renderCountdown(START)

    wait(0)

    expect(countdown.secondsLeft()).toBe(40)
    countdown.leave()
  })

  test('stops at 0 once the code expires, and stops ticking', () => {
    const countdown = renderCountdown(START)

    wait(60_000)

    expect(countdown.secondsLeft()).toBe(0)
    expect(jest.getTimerCount()).toBe(0)
    countdown.leave()
  })

  test('starts again from the lifetime for a new code', () => {
    const countdown = renderCountdown(START)
    wait(60_000)
    expect(countdown.secondsLeft()).toBe(0)

    // E.g. "Get a new code", once the last one expired
    countdown.showCode(START + 60_000)
    expect(countdown.secondsLeft()).toBe(60)
    wait(1000)

    expect(countdown.secondsLeft()).toBe(59)
    countdown.leave()
  })

  test('reads the time right away for a new code shown a while after the countdown started', () => {
    // The countdown reads the time when it starts (e.g. when the steps open), long before
    const countdown = renderCountdown(null)
    jest.setSystemTime(START + 300_000)

    // A code the Lattice1 has shown for 10 seconds already
    countdown.showCode(START + 290_000)
    wait(0)

    expect(countdown.secondsLeft()).toBe(50)
    countdown.leave()
  })

  test('stops its timers when the code goes away or the steps close', () => {
    const countdown = renderCountdown(START)
    expect(jest.getTimerCount()).toBeGreaterThan(0)

    countdown.showCode(null)
    expect(countdown.secondsLeft()).toBe(0)
    expect(jest.getTimerCount()).toBe(0)

    countdown.showCode(START)
    expect(jest.getTimerCount()).toBeGreaterThan(0)
    countdown.leave()
    expect(jest.getTimerCount()).toBe(0)
  })
})
