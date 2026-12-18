export type Network = 'FLR' | 'FLOW'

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

/** The block explorer the app opens a transaction on, by chain id, as in the app's network list */
export const BLOCK_EXPLORER_HOSTS: Record<string, string> = {
  '1': 'etherscan.io',
  '10': 'optimistic.etherscan.io',
  '137': 'polygonscan.com',
  '8453': 'basescan.org',
  '42161': 'arbiscan.io'
}
