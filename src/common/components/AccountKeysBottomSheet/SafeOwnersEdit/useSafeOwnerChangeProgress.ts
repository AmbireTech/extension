import { useCallback, useEffect, useMemo, useState } from 'react'

import { Account } from '@ambire-common/interfaces/account'
import { UserRequest } from '@ambire-common/interfaces/userRequest'
import { isSignedSafeCallsRequest } from '@ambire-common/libs/requests/requests'
import { SafeOwnerSetup } from '@ambire-common/libs/safe/ownerChanges'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import usePrevious from '@common/hooks/usePrevious'
import useToast from '@common/hooks/useToast'
import { canOwnersHereMeetThreshold } from '@common/modules/sign-account-op/components/SafeOwners/helpers'
import { playHaptic } from '@common/services/haptics'

import {
  getSafeOwnerChanges,
  hasSafeOwnerChangeCalls,
  hasSafeOwnerSetup,
  SafeOwnerChange
} from './helpers'
import useAddSafeOwnerChangeRequests from './useAddSafeOwnerChangeRequests'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

/**
 * Where the owner change of a Safe on one network stands:
 * - `preparing` - its request is being built
 * - `needsSigning` - its request waits for the user's signature, or for the switch to the Safe.
 *   Also once partly signed, while the owners in this wallet can still sign it through
 * - `waitingOtherOwners` - the user signed it, and owners outside this wallet still need to
 * - `sending` - it's being sent or was sent, and the Safe doesn't show it yet
 * - `confirmed` - the Safe has the new owners and approvals needed there
 * - `rejected` - the user rejected its request, signed or not, so the network keeps its owners
 * - `failed` - it was sent but the Safe doesn't have the new owners, or its request was never
 *   built
 */
export type SafeOwnerChangeStatus =
  | 'preparing'
  | 'needsSigning'
  | 'waitingOtherOwners'
  | 'sending'
  | 'confirmed'
  | 'rejected'
  | 'failed'

/** The statuses that leave a network with its current owners, which can be tried again */
const RETRIABLE_STATUSES: SafeOwnerChangeStatus[] = ['rejected', 'failed']

/**
 * How long a request may take to be built before its network shows as failed. Long, as a
 * network whose request shows up after it could be tried again and get a second request
 */
const MAX_PREPARING_MS = 60_000
/**
 * How long the Safe's fresh state may take to show the new owners once the change was sent.
 * Restarted by every network that is sent, so each one gets at least the whole wait
 */
const MAX_CONFIRMING_MS = 60_000
/**
 * How often the Safe's state is fetched again while a sent change isn't showing in it, as one
 * read may come from a node that hasn't seen the transaction yet
 */
const CONFIRMING_REFRESH_MS = 5_000

/**
 * The request of a network's change: `[chain id, id of the request to open, signed, waiting for
 * the switch to the Safe, waiting for owners outside this wallet, being broadcast]`
 */
type PendingRequest = [
  chainId: string,
  requestId: UserRequest['id'] | null,
  isSigned: boolean,
  isWaitingForSwitch: boolean,
  isWaitingOtherOwners: boolean,
  isBroadcasting: boolean
]

/**
 * Whether a signed request of a Safe still needs owners outside this wallet, as the signing
 * screen tells it: the owners that signed, have a key here or approve from an account here,
 * don't reach the approvals needed
 */
const needsOwnersElsewhere = (request: UserRequest) => {
  if (request.kind !== 'calls') return false
  const { accountOp, accountKeyStoreKeys, safeSmartAccountOwners, threshold } =
    request.signAccountOp
  const signed = accountOp.signed || []
  const ownersHere = [...accountKeyStoreKeys.map(({ addr }) => addr), ...safeSmartAccountOwners]
  const owners = [...new Set([...ownersHere, ...signed])].map((addr) => ({
    addr,
    hasSigned: signed.includes(addr),
    isImported: ownersHere.includes(addr)
  }))

  return !canOwnersHereMeetThreshold(owners, threshold)
}

const isSameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** The items of `next` added to `prev`, or `prev` itself when it has them all, to skip a render */
const withItems = (prev: string[], next: string[]) => {
  const missing = next.filter((item) => !prev.includes(item))
  return missing.length ? [...prev, ...missing] : prev
}

/** `prev` without the items of `items`, or `prev` itself when it has none of them */
const withoutItems = (prev: string[], items: string[]) =>
  prev.some((item) => items.includes(item)) ? prev.filter((item) => !items.includes(item)) : prev

const parseList = <T>(key: string | undefined): T[] => (key ? (JSON.parse(key) as T[]) : [])

/** Chain ids as a sorted JSON list, so a selector or a memo returns a value compared by content */
const toChainIdsKey = (chainIds: string[]) => JSON.stringify([...new Set(chainIds)].sort())

const selectCurrentRequestId = (state: AllControllersMappingType['RequestsController']) =>
  state.currentUserRequest?.id ?? null

const selectSelectedAccountAddr = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account?.addr

type Params = {
  /** The Safe whose owners change */
  account: Account
  /** The owners and approvals needed the Safe gets on each network */
  target: SafeOwnerSetup
  /** The change on each network, whose requests were just added */
  changes: SafeOwnerChange[]
}

/**
 * Follows the owner change of a Safe on each network, from its request to the Safe having the
 * new owners there. A network the user rejected, or whose change didn't go through, can be tried
 * again with a new request.
 */
const useSafeOwnerChangeProgress = ({ account, target, changes }: Params) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const addRequests = useAddSafeOwnerChangeRequests(account.addr)
  const [trackedChanges, setTrackedChanges] = useState(changes)
  const changesByChainId = useMemo(
    () => new Map(trackedChanges.map((change) => [change.chainId.toString(), change])),
    [trackedChanges]
  )

  const selectSafeStates = useCallback(
    (state: AllControllersMappingType['AccountsController']) =>
      state.accountStates?.[account.addr] ?? null,
    [account.addr]
  )
  // A string, so the screen renders only when the requests of the change do
  const selectPendingRequestsKey = useCallback(
    (state: AllControllersMappingType['RequestsController']) => {
      const pendingRequests: PendingRequest[] = []
      state.userRequests.forEach((request) => {
        if (request.kind !== 'calls' || !isSameAddress(request.meta.accountAddr, account.addr))
          return
        const change = changesByChainId.get(request.meta.chainId.toString())
        if (
          !change ||
          !hasSafeOwnerChangeCalls(request.signAccountOp.accountOp.calls, change.calls)
        )
          return

        const isSigned = isSignedSafeCallsRequest(request)
        pendingRequests.push([
          change.chainId.toString(),
          request.id,
          isSigned,
          false,
          isSigned && needsOwnersElsewhere(request),
          request.signAccountOp.isBroadcastInProgress
        ])
      })
      state.userRequestsWaitingAccountSwitch.forEach((request) => {
        if (request.kind !== 'calls' || !isSameAddress(request.meta.accountAddr, account.addr))
          return
        const change = changesByChainId.get(request.meta.chainId.toString())
        if (!change || !hasSafeOwnerChangeCalls(request.calls, change.calls)) return

        // The switch to the Safe is what the user is asked first
        pendingRequests.push([
          change.chainId.toString(),
          request.meta.switchAccountRequestId ?? null,
          false,
          true,
          false,
          false
        ])
      })

      return JSON.stringify(pendingRequests)
    },
    [account.addr, changesByChainId]
  )
  const selectSentChainIdsKey = useCallback(
    (state: AllControllersMappingType['ActivityController']) =>
      toChainIdsKey(
        (state.broadcastedButNotConfirmed[account.addr] || []).flatMap((accountOp) => {
          const change = changesByChainId.get(accountOp.chainId.toString())
          return change && hasSafeOwnerChangeCalls(accountOp.calls, change.calls)
            ? [change.chainId.toString()]
            : []
        })
      ),
    [account.addr, changesByChainId]
  )
  const { state: safeStates } = useController('AccountsController', selectSafeStates)
  const { dispatch: accountsDispatch } = useController('AccountsController')
  const { state: pendingRequestsKey, dispatch: requestsDispatch } = useController(
    'RequestsController',
    selectPendingRequestsKey
  )
  const { state: currentRequestId } = useController('RequestsController', selectCurrentRequestId)
  const { state: sentChainIdsKey } = useController('ActivityController', selectSentChainIdsKey)
  const { state: selectedAccountAddr } = useController(
    'SelectedAccountController',
    selectSelectedAccountAddr
  )
  const isSafeSelected = !!selectedAccountAddr && isSameAddress(selectedAccountAddr, account.addr)

  const pendingRequests = useMemo(
    () => parseList<PendingRequest>(pendingRequestsKey),
    [pendingRequestsKey]
  )
  const sentChainIds = useMemo(() => parseList<string>(sentChainIdsKey), [sentChainIdsKey])
  const pendingChainIds = useMemo(
    () => pendingRequests.map(([chainId]) => chainId),
    [pendingRequests]
  )
  const signedChainIdsKey = useMemo(
    () => toChainIdsKey(pendingRequests.filter(([, , isSigned]) => isSigned).map(([id]) => id)),
    [pendingRequests]
  )
  const waitingForSwitchChainIdsKey = useMemo(
    () =>
      toChainIdsKey(
        pendingRequests.filter(([, , , isWaiting]) => isWaiting).map(([chainId]) => chainId)
      ),
    [pendingRequests]
  )
  const prevSentChainIdsKey = usePrevious<string>(sentChainIdsKey)
  const prevSignedChainIdsKey = usePrevious<string>(signedChainIdsKey)
  const prevWaitingForSwitchChainIdsKey = usePrevious<string>(waitingForSwitchChainIdsKey)

  // What each network went through, as its request and transaction disappear once done
  const [seenChainIds, setSeenChainIds] = useState<string[]>([])
  const [sentEverChainIds, setSentEverChainIds] = useState<string[]>([])
  // Networks whose request isn't there yet: just added, or being built after the switch to the
  // Safe. Not ones whose request is there, so that rejecting it shows at once
  const [preparingChainIds, setPreparingChainIds] = useState<string[]>(() =>
    changes.map(({ chainId }) => chainId.toString())
  )
  // Confirmed, or failed - the fresh state of the Safe tells which
  const [confirmingChainIds, setConfirmingChainIds] = useState<string[]>([])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSeenChainIds((prev) => withItems(prev, pendingChainIds))

    setPreparingChainIds((prev) => withoutItems(prev, pendingChainIds))

    setSentEverChainIds((prev) => withItems(prev, sentChainIds))
  }, [pendingChainIds, sentChainIds])

  // Accepting the switch to the Safe takes all the waiting requests out at once, and builds
  // them back one by one. Until then they aren't anywhere, which doesn't mean they're rejected.
  // Refusing the switch leaves another account selected
  useEffect(() => {
    if (!isSafeSelected) return

    const resumingChainIds = parseList<string>(prevWaitingForSwitchChainIdsKey).filter(
      (chainId) => !pendingChainIds.includes(chainId)
    )
    if (!resumingChainIds.length) return

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreparingChainIds((prev) => withItems(prev, resumingChainIds))
  }, [isSafeSelected, prevWaitingForSwitchChainIdsKey, pendingChainIds])

  // A change leaving the signed or sent ones went through, failed, or its signed request was
  // rejected. The Safe's state there is fetched anew, so it shows the new owners as soon as
  // possible. Only a sent one waits for it, as only a sent one can still go through
  useEffect(() => {
    const stillOutChainIds = [...sentChainIds, ...pendingChainIds]
    const leftChainIds = (key: string | undefined) =>
      parseList<string>(key).filter((chainId) => !stillOutChainIds.includes(chainId))
    const leftSentChainIds = leftChainIds(prevSentChainIdsKey)
    const settledChainIds = [
      ...new Set([...leftSentChainIds, ...leftChainIds(prevSignedChainIdsKey)])
    ]
    if (!settledChainIds.length) return

    accountsDispatch({
      type: 'method',
      params: {
        method: 'updateAccountState',
        args: [
          account.addr,
          'latest',
          settledChainIds.map((chainId) => BigInt(chainId)),
          { force: true }
        ]
      }
    })
    if (!leftSentChainIds.length) return

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConfirmingChainIds((prev) => withItems(prev, leftSentChainIds))
  }, [
    account.addr,
    accountsDispatch,
    sentChainIds,
    pendingChainIds,
    prevSentChainIdsKey,
    prevSignedChainIdsKey
  ])

  useEffect(() => {
    if (!confirmingChainIds.length) return

    const timeout = setTimeout(() => setConfirmingChainIds([]), MAX_CONFIRMING_MS)

    return () => clearTimeout(timeout)
  }, [confirmingChainIds])

  // The sent networks the Safe's state doesn't show the change on yet
  const unconfirmedChainIdsKey = useMemo(
    () =>
      toChainIdsKey(
        confirmingChainIds.filter((chainId) => !hasSafeOwnerSetup(safeStates?.[chainId], target))
      ),
    [confirmingChainIds, safeStates, target]
  )
  useEffect(() => {
    const unconfirmedChainIds = parseList<string>(unconfirmedChainIdsKey)
    if (!unconfirmedChainIds.length) return

    const interval = setInterval(() => {
      accountsDispatch({
        type: 'method',
        params: {
          method: 'updateAccountState',
          args: [
            account.addr,
            'latest',
            unconfirmedChainIds.map((chainId) => BigInt(chainId)),
            { force: true }
          ]
        }
      })
    }, CONFIRMING_REFRESH_MS)

    return () => clearInterval(interval)
  }, [account.addr, accountsDispatch, unconfirmedChainIdsKey])

  useEffect(() => {
    if (!preparingChainIds.length) return

    const timeout = setTimeout(() => setPreparingChainIds([]), MAX_PREPARING_MS)

    return () => clearTimeout(timeout)
  }, [preparingChainIds])

  const statusByChainId = useMemo(() => {
    const getStatus = (chainId: string): SafeOwnerChangeStatus => {
      if (hasSafeOwnerSetup(safeStates?.[chainId], target)) return 'confirmed'
      if (sentChainIds.includes(chainId)) return 'sending'
      const pendingRequest = pendingRequests.find(([requestChainId]) => requestChainId === chainId)
      if (pendingRequest?.[5]) return 'sending'
      // Partly signed by the owners here, who can still sign it through, it still waits for the
      // user. It's sending only once broadcast
      if (pendingRequest) return pendingRequest[4] ? 'waitingOtherOwners' : 'needsSigning'
      if (confirmingChainIds.includes(chainId)) return 'sending'
      if (preparingChainIds.includes(chainId)) return 'preparing'
      if (sentEverChainIds.includes(chainId)) return 'failed'
      if (seenChainIds.includes(chainId)) return 'rejected'

      // Its request was never built
      return 'failed'
    }

    return new Map(
      trackedChanges.map(({ chainId }) => [chainId.toString(), getStatus(chainId.toString())])
    )
  }, [
    trackedChanges,
    safeStates,
    target,
    sentChainIds,
    pendingRequests,
    confirmingChainIds,
    preparingChainIds,
    sentEverChainIds,
    seenChainIds
  ])

  const networks = useMemo(
    () =>
      trackedChanges.map(({ chainId }) => ({
        chainId,
        status: statusByChainId.get(chainId.toString()) ?? 'preparing'
      })),
    [trackedChanges, statusByChainId]
  )
  const confirmedCount = networks.filter(({ status }) => status === 'confirmed').length
  const isDone = confirmedCount === networks.length
  const retriableChainIds = useMemo(
    () =>
      networks
        .filter(({ status }) => RETRIABLE_STATUSES.includes(status))
        .map(({ chainId }) => chainId),
    [networks]
  )
  // The network "Sign next" opens: the one the requests window shows, as that's the one the
  // user signs. Without it, e.g. with the window closed, the one it was on stays while it still
  // needs signing, so signing it with more than one owner doesn't move the button elsewhere.
  // Once that one is sent or rejected, the next one is the network the user started signing, if
  // any, so it gets signed through
  const [nextToSignChainId, setNextToSignChainId] = useState<string | null>(null)
  const nextToSign = useMemo(() => {
    const needsSigning = networks.filter(({ status }) => status === 'needsSigning')
    const shownChainId = pendingRequests.find(
      ([, requestId]) => requestId !== null && requestId === currentRequestId
    )?.[0]
    const shown = needsSigning.find(({ chainId }) => chainId.toString() === shownChainId)
    if (shown) return shown
    const current = needsSigning.find(({ chainId }) => chainId.toString() === nextToSignChainId)
    if (current) return current

    const partlySigned = needsSigning.find(({ chainId }) =>
      pendingRequests.some(
        ([requestChainId, , isSigned]) => requestChainId === chainId.toString() && isSigned
      )
    )

    return partlySigned ?? needsSigning[0] ?? null
  }, [networks, pendingRequests, currentRequestId, nextToSignChainId])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNextToSignChainId(nextToSign ? nextToSign.chainId.toString() : null)
  }, [nextToSign])

  const wasDone = usePrevious<boolean>(isDone)
  useEffect(() => {
    if (isDone && wasDone === false) playHaptic('success')
  }, [isDone, wasDone])

  const openNextRequest = useCallback(() => {
    if (!nextToSign) return
    const pendingRequest = pendingRequests.find(
      ([chainId]) => chainId === nextToSign.chainId.toString()
    )
    const requestId = pendingRequest?.[1]
    if (requestId === null || requestId === undefined) return

    playHaptic('tap')
    requestsDispatch({
      type: 'method',
      params: { method: 'setCurrentUserRequestById', args: [requestId] }
    })
  }, [nextToSign, pendingRequests, requestsDispatch])

  const retry = useCallback(() => {
    if (!retriableChainIds.length) return

    try {
      // From the Safe's state now, as it may have changed since the first try
      const retriedChanges = getSafeOwnerChanges({
        safeAddr: account.addr,
        safeStates,
        chainIds: retriableChainIds,
        target
      })
      const retriedKeys = retriableChainIds.map((chainId) => chainId.toString())
      const isRetried = (chainId: string) => retriedKeys.includes(chainId)

      setTrackedChanges((prev) =>
        prev.map(
          (change) => retriedChanges.find(({ chainId }) => chainId === change.chainId) ?? change
        )
      )
      setSeenChainIds((prev) => prev.filter((chainId) => !isRetried(chainId)))
      setSentEverChainIds((prev) => prev.filter((chainId) => !isRetried(chainId)))
      setPreparingChainIds((prev) => withItems(prev, retriedKeys))
      addRequests(retriedChanges)
      playHaptic('commit')
    } catch (error) {
      console.error('Failed to prepare the Safe owner changes again', error)
      captureException(error)
      playHaptic('error')
      addToast(t("We couldn't prepare the owner changes. Please try again."), { type: 'error' })
    }
  }, [retriableChainIds, account.addr, safeStates, target, addRequests, addToast, t])

  return {
    networks,
    confirmedCount,
    isDone,
    retriableCount: retriableChainIds.length,
    nextToSign,
    openNextRequest,
    retry
  }
}

export default useSafeOwnerChangeProgress
