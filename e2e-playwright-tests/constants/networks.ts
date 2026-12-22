export type Network = 'FLR' | 'FLOW'

/** The RPCs that Ambire runs, which the wallet uses for a network unless the user picks another */
export const AMBIRE_RPC_URLS = {
  ethereum: 'https://invictus.ambire.com/ethereum',
  base: 'https://invictus.ambire.com/base'
} as const

type NetworkCredentials = {
  networkName: string
  ccySymbol: string
  ccyName: string
  rpcUrl: string
  explorerUrl: string
}

type Networks = Record<Network, NetworkCredentials>

export const networks: Networks = {
  FLR: {
    networkName: 'Flare network',
    ccySymbol: 'FLR',
    ccyName: 'Flare',
    rpcUrl: 'https://flare-api.flare.network/ext/C/rpc',
    explorerUrl: 'https://flarescan.com'
  },
  FLOW: {
    networkName: 'Flow EVM Mainnet',
    ccySymbol: 'FLOW',
    ccyName: 'FLOW',
    rpcUrl: 'https://mainnet.evm.nodes.onflow.org',
    explorerUrl: 'https://evm.flowscan.io'
  }
}
