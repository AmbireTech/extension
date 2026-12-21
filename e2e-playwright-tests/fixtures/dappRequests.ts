import { BA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import { getAddress, hexlify, toUtf8Bytes } from 'ethers'

import { BrowserContext } from '@playwright/test'

/** The network of every request built here. */
export const DAPP_REQUEST_CHAIN_ID = mainConstants.chainIds.base

// Not an account of ours, and not a contract that anyone uses
export const SCAM_RECIPIENT_ADDR = '0x1111111111111111111111111111111111111111'
// A public token on Base that the test accounts do not hold
const AERODROME_TOKEN_ADDR = '0x940181a94A35A4569E4529A3CDfB74e38FD98631'

export const PERMIT_TYPES = {
  Permit: [
    { name: 'owner', type: 'address' },
    { name: 'spender', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' }
  ]
}
export const PERMIT_DOMAIN = {
  name: 'E2E Token',
  version: '1',
  chainId: DAPP_REQUEST_CHAIN_ID,
  verifyingContract: '0x2222222222222222222222222222222222222222'
}
export const PERMIT_MESSAGE = {
  owner: BA_ADDRESS,
  spender: SCAM_RECIPIENT_ADDR,
  value: '1000000',
  nonce: '0',
  deadline: '4102444800'
}

/** The params of an `eth_signTypedData_v4` request for a permit to the scam recipient. */
export const buildPermitRequest = () => [
  BA_ADDRESS,
  JSON.stringify({
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' }
      ],
      ...PERMIT_TYPES
    },
    domain: PERMIT_DOMAIN,
    primaryType: 'Permit',
    message: PERMIT_MESSAGE
  })
]

/** The params of a `personal_sign` request for this text. */
export const buildPlainMessageRequest = (text: string) => [hexlify(toUtf8Bytes(text)), BA_ADDRESS]

export const NOTE_TYPES = { Note: [{ name: 'contents', type: 'string' }] }
export const NOTE_DOMAIN = { name: 'E2E Note', version: '1', chainId: DAPP_REQUEST_CHAIN_ID }

/** The params of an `eth_signTypedData_v4` request that shows this text and moves no funds. */
export const buildNoteRequest = (contents: string) => [
  BA_ADDRESS,
  JSON.stringify({
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' }
      ],
      ...NOTE_TYPES
    },
    domain: NOTE_DOMAIN,
    primaryType: 'Note',
    message: { contents }
  })
]

/** A sign-in message as EIP-4361 defines it, for the app on `host`. */
export const buildSiweRequest = (host: string, nonce: string) => {
  const message = [
    `${host} wants you to sign in with your Ethereum account:`,
    getAddress(BA_ADDRESS),
    '',
    'Sign in to the Ambire e2e app.',
    '',
    `URI: https://${host}`,
    'Version: 1',
    `Chain ID: ${DAPP_REQUEST_CHAIN_ID}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`
  ].join('\n')

  return { message, params: [hexlify(toUtf8Bytes(message)), BA_ADDRESS] }
}

export const buildSendTransactionRequest = (to: string) => [{ from: BA_ADDRESS, to, value: '0x0' }]

const TEST_NETWORK_CHAIN_ID = 424242
const TEST_NETWORK_RPC_HOST = 'e2e-rpc.example.com'
const TEST_NETWORK_JSON_RPC_RESULTS: Record<string, string> = {
  eth_chainId: `0x${TEST_NETWORK_CHAIN_ID.toString(16)}`,
  net_version: String(TEST_NETWORK_CHAIN_ID),
  eth_blockNumber: '0x1',
  eth_getCode: '0x',
  eth_getBalance: '0x0'
}

/** The params of a `wallet_addEthereumChain` request for a network that `routeTestNetworkRpc` answers. */
export const buildAddNetworkRequest = () => [
  {
    chainId: `0x${TEST_NETWORK_CHAIN_ID.toString(16)}`,
    chainName: 'E2E Test Network',
    nativeCurrency: { name: 'E2E', symbol: 'E2E', decimals: 18 },
    rpcUrls: [`https://${TEST_NETWORK_RPC_HOST}`],
    blockExplorerUrls: ['https://e2e-explorer.example.com']
  }
]

/**
 * Answers the RPC of the test network, which the wallet asks before it adds a network. Any call
 * the wallet makes that is not listed gets an empty result, as a node that does not know it would.
 */
export const routeTestNetworkRpc = (context: BrowserContext) =>
  context.route(
    (url) => url.hostname === TEST_NETWORK_RPC_HOST,
    async (route) => {
      const body = JSON.parse(route.request().postData() || '[]')
      const answer = ({ id, method }: { id: number; method: string }) => ({
        jsonrpc: '2.0',
        id,
        result: TEST_NETWORK_JSON_RPC_RESULTS[method] ?? null
      })

      await route.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(Array.isArray(body) ? body.map(answer) : answer(body))
      })
    }
  )

// wallet_watchAsset takes an object as its params, not a list
export const buildWatchAssetRequest = () => ({
  type: 'ERC20',
  options: { address: AERODROME_TOKEN_ADDR, symbol: 'AERO', decimals: 18 }
})

/** The stored record of an app that the user connected, for the `dappsV2` storage key. */
export const buildConnectedDapp = (host: string) => ({
  id: host,
  name: host,
  url: `https://${host}`,
  description: '',
  icon: null as string | null,
  chainIds: [DAPP_REQUEST_CHAIN_ID],
  chainId: DAPP_REQUEST_CHAIN_ID,
  isConnected: true,
  connectedSources: ['injected'],
  isFeatured: false,
  isCustom: true,
  favorite: false,
  blacklisted: 'VERIFIED'
})
