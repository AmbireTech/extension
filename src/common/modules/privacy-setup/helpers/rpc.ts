import { INVICTUS_RPC_URL_IDENTIFIER } from '@ambire-common/consts/networks'
import type { Network } from '@ambire-common/interfaces/network'

/** Whether the RPC is the Ambire RPC proxy, which every predefined network uses by default */
export const isAmbireRpcUrl = (rpcUrl: string) => rpcUrl.includes(INVICTUS_RPC_URL_IDENTIFIER)

/** The RPC address without its protocol and trailing slash, as the user would type it */
export const getReadableRpcUrl = (rpcUrl: string) => {
  const protocolEnd = rpcUrl.indexOf('://')
  const withoutProtocol = protocolEnd === -1 ? rpcUrl : rpcUrl.slice(protocolEnd + 3)

  return withoutProtocol.endsWith('/') ? withoutProtocol.slice(0, -1) : withoutProtocol
}

/**
 * Who runs an RPC: Ambire (its RPC proxy), a public provider that came with the network's
 * config, or whoever the user picked when they added it themselves
 */
export type RpcType = 'ambire' | 'public' | 'own'

export const getRpcType = (network: Pick<Network, 'userRpcUrls'>, rpcUrl: string): RpcType => {
  if (isAmbireRpcUrl(rpcUrl)) return 'ambire'
  if (network.userRpcUrls?.includes(rpcUrl)) return 'own'

  return 'public'
}

/**
 * The RPC a network uses: who runs it and its address, or only who runs it for the Ambire RPC
 * proxy, whose address says nothing to the user
 */
export const getRpcConnectionLabel = (
  network: Pick<Network, 'selectedRpcUrl' | 'userRpcUrls'>,
  rpcTypeLabels: Record<RpcType, string>
) => {
  const rpcType = getRpcType(network, network.selectedRpcUrl)
  if (rpcType === 'ambire') return rpcTypeLabels.ambire

  return `${rpcTypeLabels[rpcType]} · ${getReadableRpcUrl(network.selectedRpcUrl)}`
}

/** How the wallet connects to a network: not at all, or through an RPC of a type */
type NetworkConnectionType = 'disabled' | RpcType

const getNetworkConnectionType = (
  network: Pick<Network, 'disabled' | 'selectedRpcUrl' | 'userRpcUrls'>
): NetworkConnectionType => {
  if (network.disabled) return 'disabled'

  return getRpcType(network, network.selectedRpcUrl)
}

/** How many of the networks connect each way */
export const countNetworkConnectionTypes = (networks: Network[]) =>
  networks.reduce<Record<NetworkConnectionType, number>>(
    (counts, network) => {
      const type = getNetworkConnectionType(network)

      return { ...counts, [type]: counts[type] + 1 }
    },
    { disabled: 0, ambire: 0, public: 0, own: 0 }
  )
