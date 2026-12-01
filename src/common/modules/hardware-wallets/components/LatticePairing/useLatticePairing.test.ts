import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'

import useLatticePairing, { LatticePairing } from './useLatticePairing'

// Lets `act` wait for the updates the hook makes after a controller call
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type PendingPairing = { isReconnect: boolean; codeShownAt: number | null } | null

/** The LatticeController state the hook reads, set per test */
let mockLatticeState: { pendingPairing: PendingPairing; signingStatus?: string | null } = {
  pendingPairing: null
}
const mockDispatch = jest.fn()
/** Answers each controller call with the next result, or fails with it when it's an error */
const mockDispatchAndWait = jest.fn()

jest.mock('@common/config/env', () => ({ isMobile: false }))
jest.mock('@common/hooks/useController', () => ({
  __esModule: true,
  default: (_name: string, selector: (state: any) => any) => ({
    state: selector(mockLatticeState),
    dispatch: mockDispatch,
    dispatchAndWait: mockDispatchAndWait
  })
}))

const answerWith = (...results: (string | Error)[]) => {
  mockDispatchAndWait.mockImplementation(async () => {
    const result = results.shift()
    if (result instanceof Error) throw result
    return result
  })
}

const calledMethods = () =>
  mockDispatchAndWait.mock.calls.map(([action]) => (action as any).params.method)

/** Renders the hook. `showAgain` renders it again, as when the controller state changes */
const renderPairing = async () => {
  let pairing: LatticePairing | undefined
  const Probe = () => {
    pairing = useLatticePairing()
    return null
  }
  let renderer: TestRenderer.ReactTestRenderer | undefined
  await act(async () => {
    renderer = TestRenderer.create(React.createElement(Probe))
  })
  return {
    current: () => pairing!,
    showAgain: () =>
      act(async () => {
        renderer!.update(React.createElement(Probe))
      })
  }
}

describe('useLatticePairing, a connected Lattice1 that shows a code again', () => {
  beforeEach(() => {
    mockLatticeState = { pendingPairing: null }
    mockDispatch.mockClear()
    mockDispatchAndWait.mockReset()
  })

  test('asks for that code instead of showing it as connected', async () => {
    answerWith('paired', 'needsCode')
    const pairing = await renderPairing()
    expect(pairing.current().step).toBe('connected')

    // E.g. the account picker found it no longer paired, while this screen stayed mounted
    mockLatticeState = { pendingPairing: { isReconnect: true, codeShownAt: 1000 } }
    await pairing.showAgain()

    expect(calledMethods()).toEqual(['connectSavedLattice', 'connectSavedLattice'])
    expect(pairing.current().step).toBe('code')
  })

  test('asks once per code, so a failure is not repeated', async () => {
    answerWith('paired', new Error('Your Lattice1 is offline'), 'needsCode')
    const pairing = await renderPairing()
    mockLatticeState = { pendingPairing: { isReconnect: true, codeShownAt: 1000 } }
    await pairing.showAgain()
    await pairing.showAgain()

    expect(calledMethods()).toHaveLength(2)
    expect(pairing.current().step).toBe('connected')
    expect(pairing.current().error).toBe('Your Lattice1 is offline')

    // A new code is asked for again
    mockLatticeState = { pendingPairing: { isReconnect: true, codeShownAt: 2000 } }
    await pairing.showAgain()

    expect(calledMethods()).toHaveLength(3)
    expect(pairing.current().step).toBe('code')
  })

  test('does nothing while the saved Lattice1 is paired, or another one waits for a code', async () => {
    answerWith('paired')
    const pairing = await renderPairing()

    // E.g. a new Lattice1 being paired on another screen
    mockLatticeState = { pendingPairing: { isReconnect: false, codeShownAt: 1000 } }
    await pairing.showAgain()
    // The code expired
    mockLatticeState = { pendingPairing: { isReconnect: true, codeShownAt: null } }
    await pairing.showAgain()

    expect(calledMethods()).toEqual(['connectSavedLattice'])
    expect(pairing.current().step).toBe('connected')
  })

  test('leaves a code a signature waits for to the signing window', async () => {
    answerWith('paired')
    const pairing = await renderPairing()

    // E.g. signing in another window found the Lattice1 no longer paired
    mockLatticeState = {
      pendingPairing: { isReconnect: true, codeShownAt: 1000 },
      signingStatus: 'needsPairing'
    }
    await pairing.showAgain()

    expect(calledMethods()).toEqual(['connectSavedLattice'])
    expect(pairing.current().step).toBe('connected')
  })

  test('leaves the code the user just typed, when its state arrives after the reply', async () => {
    answerWith('needsCode', 'paired')
    const pairing = await renderPairing()
    mockLatticeState = { pendingPairing: { isReconnect: true, codeShownAt: 1000 } }
    await pairing.showAgain()
    expect(pairing.current().step).toBe('code')

    // The reply comes first, and the state still shows the code (e.g. this screen is out of
    // focus once the account picker opens, so its state arrives only when it's back)
    await act(async () => {
      await pairing.current().submitPairingCode('ABCDEFGH')
    })
    await pairing.showAgain()

    expect(calledMethods()).toEqual(['connectSavedLattice', 'submitPairingCode'])
    expect(pairing.current().step).toBe('connected')
  })

  test('does nothing in another step, which already asks the user', async () => {
    answerWith('noSavedSession')
    const pairing = await renderPairing()
    expect(pairing.current().step).toBe('credentials')

    mockLatticeState = { pendingPairing: { isReconnect: true, codeShownAt: 1000 } }
    await pairing.showAgain()

    expect(calledMethods()).toEqual(['connectSavedLattice'])
  })
})
