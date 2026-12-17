import { useCallback, useEffect, useRef, useState } from 'react'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import useController from '@common/hooks/useController'
import type { DispatchAndWait } from '@common/hooks/useController/useController'
import { ReplyTimeoutError } from '@common/hooks/useController/waitForReply'
import useLatestCallback from '@common/hooks/useLatestCallback'
import type { LatticeConnectResult } from '@common/modules/hardware-wallets/controllers/LatticeController'
import {
  LATTICE_ERROR_MESSAGES,
  LATTICE_REPLY_TIMEOUT_MS
} from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'
import { playHaptic } from '@common/services/haptics'

/**
 * Where connecting a Lattice1 is:
 * - `checking`: reconnecting the saved Lattice1
 * - `connected`: the Lattice1 is connected
 * - `credentials`: asking for the device ID and password
 * - `code`: asking for the code the Lattice1 shows
 */
export type LatticePairingStep = 'checking' | 'connected' | 'credentials' | 'code'

const STEP_BY_RESULT: Record<LatticeConnectResult, LatticePairingStep> = {
  paired: 'connected',
  needsCode: 'code',
  noSavedSession: 'credentials'
}

const NO_ANSWER_MESSAGE = 'Your Lattice1 took too long to answer. Please try again.'

const selectPendingPairing = (state: AllControllersMappingType['LatticeController']) =>
  state.pendingPairing

const selectSigningStatus = (state: AllControllersMappingType['LatticeController']) =>
  state.signingStatus

type PairingAction = Parameters<DispatchAndWait<'LatticeController'>>[0]

/**
 * Who started an action: the user (a button, the code) or the hook itself (reconnecting the
 * saved Lattice1 when the screen opens, or asking for a code it shows). Only the user's actions
 * play a haptic, as only their result is one the user waited for
 */
type ActionSource = 'user' | 'hook'

/**
 * Connects a Lattice1 through `LatticeController`: reconnects the saved one on mount, then
 * walks the user through the device ID and password and the pairing code. Each action
 * resolves with `{ result }`, or with null when it failed (with `error` set for the user) or
 * another action was still running. Leaving cancels a pairing that waits for a code.
 */
const useLatticePairing = () => {
  const {
    state: pendingPairing,
    dispatch,
    dispatchAndWait
  } = useController('LatticeController', selectPendingPairing)
  const { state: signingStatus } = useController('LatticeController', selectSigningStatus)
  const [step, setStep] = useState<LatticePairingStep>('checking')
  const [error, setError] = useState<string | null>(null)
  // Busy from the start, reconnecting the saved Lattice1
  const [isBusy, setIsBusy] = useState(true)
  // Blocks a second action while one runs, without waiting for a re-render
  const isBusyRef = useRef(true)
  // No haptic once the user left, e.g. for the pairing that leaving cancels
  const isMountedRef = useRef(true)

  /** Sends the action, once marked busy, and sets the step from its result or the error */
  const perform = useCallback(
    async (
      action: PairingAction,
      source: ActionSource
    ): Promise<{ result: LatticeConnectResult | undefined } | null> => {
      const shouldPlayHaptic = () => source === 'user' && isMountedRef.current
      try {
        const result: LatticeConnectResult | undefined = await dispatchAndWait(
          action,
          LATTICE_REPLY_TIMEOUT_MS
        )
        if (result) setStep(STEP_BY_RESULT[result])
        // Connected, which the user waited for. Not when the Lattice1 now shows a code, as the
        // user has more to do
        if (result === 'paired' && shouldPlayHaptic()) playHaptic('success')
        return { result }
      } catch (e) {
        if (shouldPlayHaptic()) playHaptic('error')
        // The controller explains its errors in plain language, the reply timeout doesn't
        if (e instanceof ReplyTimeoutError) {
          console.error('Lattice1 pairing: no reply in time', e)
          setError(NO_ANSWER_MESSAGE)
        } else {
          setError(e instanceof Error ? e.message : LATTICE_ERROR_MESSAGES.unknown)
        }
        return null
      } finally {
        isBusyRef.current = false
        setIsBusy(false)
      }
    },
    [dispatchAndWait]
  )

  const run = useCallback(
    (action: PairingAction, source: ActionSource = 'user') => {
      if (isBusyRef.current) return Promise.resolve(null)

      isBusyRef.current = true
      setIsBusy(true)
      setError(null)
      return perform(action, source)
    },
    [perform]
  )

  const connectSavedLattice = useCallback(
    () => run({ type: 'method', params: { method: 'connectSavedLattice', args: [] } }),
    [run]
  )

  /** `connectSavedLattice` started by the hook, not by the user */
  const askForShownCode = useCallback(
    () => run({ type: 'method', params: { method: 'connectSavedLattice', args: [] } }, 'hook'),
    [run]
  )

  const connectWithCredentials = useCallback(
    (deviceId: string, password: string, relayUrl: string) =>
      run({
        type: 'method',
        params: { method: 'connectWithCredentials', args: [deviceId, password, relayUrl] }
      }),
    [run]
  )

  const submitPairingCode = useCallback(
    (code: string) =>
      run({ type: 'method', params: { method: 'submitPairingCode', args: [code] } }),
    [run]
  )

  const requestNewPairingCode = useCallback(
    () => run({ type: 'method', params: { method: 'requestNewPairingCode', args: [] } }),
    [run]
  )

  /** Stops waiting for a code and goes back to the device ID and password */
  const cancelPairing = useCallback(() => {
    dispatch({ type: 'method', params: { method: 'cancelPairing', args: [] } })
    setError(null)
    setStep('credentials')
  }, [dispatch])

  /** Forgets the saved Lattice1, to connect another one with its device ID and password */
  const switchToAnotherLattice = useCallback(async () => {
    const reply = await run({ type: 'method', params: { method: 'forgetLattice', args: [] } })
    if (reply) setStep('credentials')
  }, [run])

  // Stable, so the effect below runs only on mount and unmount. `dispatch` changes once the
  // window ID loads (see the controllers middleware), which must not connect a second time
  const connectSavedLatticeOnMount = useLatestCallback(() =>
    perform({ type: 'method', params: { method: 'connectSavedLattice', args: [] } }, 'hook')
  )
  const cancelPairingOnLeave = useLatestCallback(() =>
    dispatch({ type: 'method', params: { method: 'cancelPairing', args: [] } })
  )

  useEffect(() => {
    isMountedRef.current = true
    // Already marked busy by the initial state
    void connectSavedLatticeOnMount()
    return () => {
      isMountedRef.current = false
      // A pairing left waiting for a code is cancelled, so the Lattice1 closes its code screen
      cancelPairingOnLeave()
    }
  }, [connectSavedLatticeOnMount, cancelPairingOnLeave])

  // The step shows the saved Lattice1 as connected, but it no longer is and shows a code, e.g.
  // the account picker found it no longer paired while the mobile stack kept this screen
  // mounted. Asks for that code, which sends nothing to the Lattice1 (see
  // `LatticeController.connectSavedLattice`). Driven by the state, not by the screen being
  // shown again, as the state of a screen out of focus arrives only after it is back. Once per
  // code, so a failure doesn't repeat it. Not a code a signature waits for, which the signing
  // window asks for: this screen could cancel that pairing (e.g. its Cancel, or leaving it)
  const isCodeForSignature = signingStatus === 'needsPairing'
  const waitingCodeShownAt =
    pendingPairing?.isReconnect && !isCodeForSignature ? pendingPairing.codeShownAt : null
  const handledCodeShownAtRef = useRef<number | null>(null)
  useEffect(() => {
    if (!waitingCodeShownAt) return
    // A code this screen asks for itself, e.g. the one the user just typed. Its state can still
    // show it once paired, as the reply arrives first (and the state of a screen out of focus
    // only once it is back), and asking for it again would replace the pairing just made
    if (step !== 'connected') {
      handledCodeShownAtRef.current = waitingCodeShownAt
      return
    }
    if (isBusy || handledCodeShownAtRef.current === waitingCodeShownAt) return

    handledCodeShownAtRef.current = waitingCodeShownAt
    void askForShownCode()
  }, [step, isBusy, waitingCodeShownAt, askForShownCode])

  return {
    step,
    error,
    isBusy,
    pendingPairing,
    connectSavedLattice,
    connectWithCredentials,
    submitPairingCode,
    requestNewPairingCode,
    cancelPairing,
    switchToAnotherLattice
  }
}

/** What `useLatticePairing` gives: the step, its error and the pairing actions */
export type LatticePairing = ReturnType<typeof useLatticePairing>

export default useLatticePairing
