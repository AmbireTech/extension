import { AccountOnchainState } from '@ambire-common/interfaces/account'
import { Call } from '@ambire-common/libs/accountOp/types'
import {
  getSafeOwnerChangeCalls,
  isSafeOwnerChangeCall,
  SafeOwnerSetup
} from '@ambire-common/libs/safe/ownerChanges'

/** The calls that change a Safe's owners on one network, sent there as one request */
export type SafeOwnerChange = { chainId: bigint; calls: Call[] }

/** The states of a Safe by network, keyed by chain id, as the AccountsController keeps them */
export type SafeNetworkStates = Record<string, AccountOnchainState | undefined> | null

/** An owner change whose requests were added: the setup it starts from, the one it makes, and how */
export type SentSafeOwnerChange = {
  /** The owners and approvals needed of the edited group, before the change */
  previous: SafeOwnerSetup
  /** The owners and approvals needed the Safe gets on each network */
  target: SafeOwnerSetup
  /** The change on each network, whose requests were added */
  changes: SafeOwnerChange[]
}

const isSameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** Chain ids as a sorted JSON list, so a selector or a memo returns a value compared by content */
export const toChainIdsKey = (chainIds: string[]) => JSON.stringify([...new Set(chainIds)].sort())

/** The items of a JSON list, e.g. made by `toChainIdsKey`, or none when there is no list */
export const parseList = <T>(key: string | undefined): T[] => (key ? (JSON.parse(key) as T[]) : [])

/** Whether any of `calls` changes the owners or the approvals needed of the Safe */
export const hasAnySafeOwnerChangeCall = (safeAddr: string, calls: Pick<Call, 'to' | 'data'>[]) =>
  calls.some((call) => isSafeOwnerChangeCall(safeAddr, call))

/**
 * The changes that give the Safe the `target` owners and approvals needed on each network,
 * leaving out the networks that already have them, e.g. changed from another device.
 * Throws when the Safe isn't active on one of the networks.
 */
export const getSafeOwnerChanges = ({
  safeAddr,
  safeStates,
  chainIds,
  target
}: {
  safeAddr: string
  safeStates: SafeNetworkStates
  chainIds: bigint[]
  target: SafeOwnerSetup
}): SafeOwnerChange[] =>
  chainIds
    .map((chainId) => {
      // From each network's own state: the owners of a group are the same, but their order in
      // the Safe, which removing an owner depends on, can differ between networks
      const networkState = safeStates?.[chainId.toString()]
      if (!networkState?.isDeployed)
        throw new Error(`Safe owners edit: no state of the Safe on chain ${chainId}`)

      const calls = getSafeOwnerChangeCalls({
        safeAddr,
        current: { owners: networkState.associatedKeys, threshold: networkState.threshold },
        next: target
      })
      return { chainId, calls }
    })
    .filter(({ calls }) => !!calls.length)

/** Whether the Safe has the `target` owners, in any order, and approvals needed on a network */
export const hasSafeOwnerSetup = (
  networkState: AccountOnchainState | undefined,
  target: SafeOwnerSetup
) => {
  if (!networkState?.isDeployed || networkState.threshold !== target.threshold) return false
  if (networkState.associatedKeys.length !== target.owners.length) return false

  return target.owners.every((owner) =>
    networkState.associatedKeys.some((key) => isSameAddress(key, owner))
  )
}

/**
 * Whether `calls` hold every one of `changeCalls`, e.g. a request or a sent transaction that
 * makes an owner change. They may hold other calls too, batched with them.
 */
export const hasSafeOwnerChangeCalls = (calls: Pick<Call, 'to' | 'data'>[], changeCalls: Call[]) =>
  changeCalls.every((changeCall) =>
    calls.some(
      (call) =>
        !!call.to &&
        !!changeCall.to &&
        isSameAddress(call.to, changeCall.to) &&
        call.data.toLowerCase() === changeCall.data.toLowerCase()
    )
  )

/** The owners `target` adds to `previous` and the ones it removes, ignoring the address case */
export const getSafeOwnerDiff = (previous: SafeOwnerSetup, target: SafeOwnerSetup) => {
  const isIn = (owners: string[], owner: string) =>
    owners.some((other) => isSameAddress(other, owner))

  return {
    addedOwners: target.owners.filter((owner) => !isIn(previous.owners, owner)),
    removedOwners: previous.owners.filter((owner) => !isIn(target.owners, owner))
  }
}
