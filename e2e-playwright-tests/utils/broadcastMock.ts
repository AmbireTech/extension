import {
  AbiCoder,
  id,
  keccak256,
  toQuantity,
  toUtf8Bytes,
  Transaction,
  ZeroAddress,
  ZeroHash,
  zeroPadValue
} from 'ethers'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

import { BrowserContext, Request, Route, test, TestInfo } from '@playwright/test'

import { CONFIRMED_NONCE_SETTLE_MS } from '../../src/ambire-common/src/consts/activity'
import { MOCKED_BROADCAST_ANNOTATION } from '../constants/annotations'
import { HTTP_STATUS_OK } from './routeMock'

/** How a test sends its transaction: for real, or answered by the broadcast mock so nothing reaches a chain. */
export type BroadcastMode = 'real' | 'mocked'

export const RPC_METHODS = {
  sendRawTransaction: 'eth_sendRawTransaction',
  sendUserOperation: 'eth_sendUserOperation',
  estimateUserOperationGas: 'eth_estimateUserOperationGas',
  getTransactionReceipt: 'eth_getTransactionReceipt',
  getTransactionByHash: 'eth_getTransactionByHash',
  getTransactionCount: 'eth_getTransactionCount',
  estimateGas: 'eth_estimateGas',
  blockNumber: 'eth_blockNumber',
  getUserOperationReceipt: 'eth_getUserOperationReceipt',
  getUserOperationByHash: 'eth_getUserOperationByHash',
  pimlicoGetUserOperationStatus: 'pimlico_getUserOperationStatus',
  biconomyGetUserOperationStatus: 'biconomy_getUserOperationStatus'
}

/** A JSON-RPC method with one of these in its name can send something, so the mock never lets an unknown one through */
const BROADCAST_METHOD_MARKERS = ['send', 'submit', 'broadcast']
/** A POST with one of these in a path segment can send something, so the mock never lets an unknown one through */
const BROADCAST_PATH_MARKERS = ['submit', 'broadcast']

/** The relayer route that gets every raw transaction the app sends, to credit the Gas Tank */
const RELAYER_EOA_SUBMIT_SEGMENT = 'eoaSubmitTxn'
const COW_SWAP_HOST_SUFFIX = 'cow.fi'
const COW_SWAP_ORDERS_SEGMENT = 'orders'

const HTTP_POST = 'POST'
const JSON_RPC_VERSION = '2.0'
const JSON_RPC_INTERNAL_ERROR = -32603
const BLOCK_NUMBER_REQUEST_ID = 1
const ROUTE_URL_PATTERN = '**/*'
// The sign screen keeps estimating and loading gas prices, so the background sends requests often
const BACKGROUND_REQUEST_TIMEOUT_MS = 30000

const ERC_4337_ENTRYPOINT = '0x0000000071727De22E5E9d8BAf0edAc6f37da032'
const USER_OPERATION_EVENT_TOPIC = id(
  'UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)'
)
const RECEIPT_STATUS_SUCCESS = '0x1'
const RECEIPT_TYPE_EIP1559 = '0x2'
// Any limit works, as a mocked transaction never reaches a chain
const MOCKED_GAS_LIMIT = 1_000_000n
const MOCKED_BUNDLER_ADDRESS = ZeroAddress
const PIMLICO_INCLUDED_STATUS = 'included'
const BICONOMY_CONFIRMED_STATE = 'CONFIRMED'

// Activity reads a mocked receipt a moment after the mock answers it, and holds the nonce from then
const MOCKED_RECEIPT_READ_MARGIN_MS = 5000
// Playwright clears the output folder at the start of each run, so a marker lives for one run
const REAL_BROADCAST_MARKERS_FOLDER = 'real-broadcasts'

/** When the mock last confirmed a transaction in each context, so a later real one can wait for its nonce */
const lastMockedConfirmationAt = new WeakMap<BrowserContext, number>()

const JSON_HEADERS = { 'access-control-allow-origin': '*' }

type JsonRpcCall = { jsonrpc?: string; id: number | string | null; method: string; params?: any[] }

type JsonRpcResponse = {
  jsonrpc: string
  id: JsonRpcCall['id']
  result?: unknown
  error?: { code: number; message: string }
}

/** The JSON-RPC calls that fail, and how. A call fails when it matches both `url` and `methods`. */
export type JsonRpcFailure = {
  /** The host and optional path start of the node or the bundler, e.g. `invictus.ambire.com/base`. Any when left out. */
  url?: string
  /** The JSON-RPC methods that fail. All when left out. */
  methods?: string[]
  /** What the node or the bundler answers. When left out it gives no answer, as when it is down. */
  refusal?: string
}

type CallPlan =
  | { kind: 'answer'; getResult: () => Promise<unknown> }
  | { kind: 'refuse'; message: string }
  | { kind: 'forward'; adjustResult?: (result: unknown) => unknown }
  | { kind: 'block'; description: string }

type MockedUserOperation = { hash: string; sender: string; nonce: string; paymaster: string }

type MockedTransaction = {
  hash: string
  from: string
  to: string
  /** Missing for a user operation, as the bundler signs its transaction */
  signedTransaction?: Transaction
  /** A pending transaction has no receipt and its nonce is not used yet */
  isPending: boolean
  userOperation?: MockedUserOperation
  /** The latest block when the receipt was first asked for, so the app can load that block */
  blockNumber?: number
}

const FORWARD: CallPlan = { kind: 'forward' }

const isJsonRpcCall = (value: any): value is JsonRpcCall =>
  !!value && typeof value === 'object' && typeof value.method === 'string'

const parseJsonRpcCalls = (
  body: string | null
): { calls: JsonRpcCall[]; isBatch: boolean } | null => {
  if (!body) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return null
  }

  if (Array.isArray(parsed))
    return parsed.every(isJsonRpcCall) ? { calls: parsed, isBatch: true } : null

  return isJsonRpcCall(parsed) ? { calls: [parsed], isBatch: false } : null
}

const includesMarker = (text: string, markers: string[]) =>
  markers.some((marker) => text.toLowerCase().includes(marker))

const isCowSwapOrderSubmit = (url: URL) =>
  url.hostname.endsWith(COW_SWAP_HOST_SUFFIX) &&
  url.pathname.split('/').filter(Boolean).at(-1) === COW_SWAP_ORDERS_SEGMENT

const toLowerHash = (value: unknown) => (typeof value === 'string' ? value.toLowerCase() : '')

const jsonRpcResult = (call: JsonRpcCall, result: unknown): JsonRpcResponse => ({
  jsonrpc: JSON_RPC_VERSION,
  id: call.id,
  result
})

/** The answer of a node for a transaction that waits in its mempool. */
const toPendingTransactionResponse = (transaction: Transaction) => {
  const { signature } = transaction
  if (!signature) throw new Error('the pending transaction has no signature')

  return {
    hash: transaction.hash,
    type: toQuantity(transaction.type ?? 0),
    chainId: toQuantity(transaction.chainId),
    nonce: toQuantity(transaction.nonce),
    from: transaction.from,
    to: transaction.to,
    value: toQuantity(transaction.value),
    input: transaction.data,
    gas: toQuantity(transaction.gasLimit),
    gasPrice: toQuantity(transaction.gasPrice ?? transaction.maxFeePerGas ?? 0),
    ...(transaction.maxFeePerGas !== null && {
      maxFeePerGas: toQuantity(transaction.maxFeePerGas),
      maxPriorityFeePerGas: toQuantity(transaction.maxPriorityFeePerGas ?? 0)
    }),
    accessList: transaction.accessList ?? [],
    r: signature.r,
    s: signature.s,
    v: toQuantity(signature.v),
    yParity: toQuantity(signature.yParity),
    blockHash: null as string | null,
    blockNumber: null as string | null,
    transactionIndex: null as string | null
  }
}

const isFailureOf = (failure: JsonRpcFailure, call: JsonRpcCall, url: URL) =>
  (!failure.url || `${url.host}${url.pathname}`.startsWith(failure.url)) &&
  (!failure.methods || failure.methods.includes(call.method))

const jsonRpcError = (call: JsonRpcCall, message: string): JsonRpcResponse => ({
  jsonrpc: JSON_RPC_VERSION,
  id: call.id,
  error: { code: JSON_RPC_INTERNAL_ERROR, message }
})

const reportMockedBroadcast = (reason: string) => {
  test.info().annotations.push({ type: MOCKED_BROADCAST_ANNOTATION, description: reason })
  console.warn(`⚠️ Broadcast mocked: ${reason}`)
}

class BroadcastMock {
  readonly blockedRequests: string[] = []

  answeredBroadcastCount = 0

  #failures = new Set<JsonRpcFailure>()

  #context: BrowserContext

  #isContextClosed = false

  #transactionsByHash = new Map<string, MockedTransaction>()

  #transactionsByUserOperationHash = new Map<string, MockedTransaction>()

  /** Every raw transaction the app sent, in order, also the ones that were replaced */
  readonly signedTransactions: Transaction[] = []

  #isHoldingTransactions = false

  #hasSeenBackgroundRequest = false

  #onBackgroundRequestSeen?: () => void

  constructor(context: BrowserContext) {
    this.#context = context
  }

  async start() {
    this.#context.once('close', this.#onContextClose)
    await this.#context.route(ROUTE_URL_PATTERN, this.#handleRoute)
  }

  async stop() {
    this.#context.off('close', this.#onContextClose)
    // A closed context drops its routes by itself
    if (this.#isContextClosed) return

    await this.#context.unroute(ROUTE_URL_PATTERN, this.#handleRoute)
  }

  /**
   * Resolves once the mock has routed a JSON-RPC request of the extension's service worker, which
   * proves the background's broadcasts reach it. Throws after `BACKGROUND_REQUEST_TIMEOUT_MS`.
   */
  async waitForBackgroundRequest() {
    if (this.#hasSeenBackgroundRequest) return

    let timeoutId: ReturnType<typeof setTimeout> | undefined
    try {
      await new Promise<void>((resolve, reject) => {
        this.#onBackgroundRequestSeen = resolve
        timeoutId = setTimeout(
          () =>
            reject(
              new Error(
                `The broadcast mock saw no request of the extension's background in ${BACKGROUND_REQUEST_TIMEOUT_MS} ms, so it cannot stop a broadcast. The test stops before signing.`
              )
            ),
          BACKGROUND_REQUEST_TIMEOUT_MS
        )
      })
    } finally {
      clearTimeout(timeoutId)
      this.#onBackgroundRequestSeen = undefined
    }
  }

  /** Makes the matching calls fail until the returned function runs. */
  addFailure(failure: JsonRpcFailure) {
    this.#failures.add(failure)

    return () => {
      this.#failures.delete(failure)
    }
  }

  /** Keeps every raw transaction sent from now on pending until `confirmTransaction` runs for it. */
  holdTransactions() {
    this.#isHoldingTransactions = true
  }

  /** Confirms a pending transaction. The ones it takes the place of are gone from the chain. */
  confirmTransaction({ hash }: Transaction) {
    const transaction = this.#transactionsByHash.get(toLowerHash(hash))
    if (!transaction?.isPending) {
      throw new Error(`The broadcast mock holds no pending transaction ${hash}`)
    }

    transaction.isPending = false
    this.#transactionsByHash.forEach((other, key) => {
      const isReplaced =
        other.isPending &&
        other.from === transaction.from &&
        other.signedTransaction?.nonce === transaction.signedTransaction?.nonce
      if (isReplaced) this.#transactionsByHash.delete(key)
    })
  }

  #getSentNonces(sender: unknown, { onlyConfirmed = false } = {}) {
    return [...this.#transactionsByHash.values()].flatMap(
      ({ from, isPending, signedTransaction }) => {
        if (!signedTransaction || toLowerHash(from) !== toLowerHash(sender)) return []

        return onlyConfirmed && isPending ? [] : [signedTransaction.nonce]
      }
    )
  }

  #findFailure(call: JsonRpcCall, url: URL) {
    return [...this.#failures].find((failure) => isFailureOf(failure, call, url))
  }

  #onContextClose = () => {
    this.#isContextClosed = true
  }

  #handleRoute = async (route: Route, request: Request) => {
    if (request.method() !== HTTP_POST) return route.fallback()

    const url = new URL(request.url())
    const pathSegments = url.pathname.split('/').filter(Boolean)

    if (pathSegments.includes(RELAYER_EOA_SUBMIT_SEGMENT)) {
      return route.fulfill({
        status: HTTP_STATUS_OK,
        headers: JSON_HEADERS,
        json: { success: true }
      })
    }

    if (isCowSwapOrderSubmit(url)) return this.#block(route, `a CoW Swap order to ${url.host}`)

    const broadcastSegment = pathSegments.find((segment) =>
      includesMarker(segment, BROADCAST_PATH_MARKERS)
    )
    // Only the host is named, as some paths hold API keys
    if (broadcastSegment)
      return this.#block(route, `a "${broadcastSegment}" request to ${url.host}`)

    const parsed = parseJsonRpcCalls(request.postData())
    if (!parsed) return route.fallback()

    if (request.serviceWorker()) {
      this.#hasSeenBackgroundRequest = true
      this.#onBackgroundRequestSeen?.()
    }

    const { calls, isBatch } = parsed
    const failures = calls.map((call) => this.#findFailure(call, url))
    // One request carries the whole batch, so no call in it gets an answer from a node that is down
    if (failures.some((failure) => failure && !failure.refusal)) return route.abort('failed')

    const plans = calls.map((call, index): CallPlan => {
      const refusal = failures[index]?.refusal
      return refusal ? { kind: 'refuse', message: refusal } : this.#planCall(call, route)
    })

    const blockedDescriptions = plans.flatMap((plan) =>
      plan.kind === 'block' ? [plan.description] : []
    )
    if (blockedDescriptions.length) {
      return this.#block(route, `${blockedDescriptions.join(', ')} to ${url.host}`)
    }

    const isPlainForward = plans.every((plan) => plan.kind === 'forward' && !plan.adjustResult)
    if (isPlainForward) return route.fallback()

    try {
      await this.#fulfill(route, calls, plans, isBatch)
    } catch (error) {
      // The app sees the same as a request that failed on the network
      console.error(`❌ Broadcast mock could not answer a request to ${url.host}`, error)
      await route.abort('failed')
    }
  }

  async #block(route: Route, description: string) {
    this.blockedRequests.push(description)
    console.error(`❌ Broadcast mock blocked ${description}`)
    await route.abort('blockedbyclient')
  }

  async #fulfill(route: Route, calls: JsonRpcCall[], plans: CallPlan[], isBatch: boolean) {
    const forwardedCalls = calls.filter((_, index) => plans[index].kind === 'forward')
    let forwardedResponses: JsonRpcResponse[] = []

    if (forwardedCalls.length) {
      const response = await route.fetch({
        postData: JSON.stringify(isBatch ? forwardedCalls : forwardedCalls[0])
      })
      const body = await response.text()
      try {
        const parsedBody = JSON.parse(body)
        forwardedResponses = Array.isArray(parsedBody) ? parsedBody : [parsedBody]
      } catch {
        // Not JSON-RPC, so there is nothing to adjust. Pass the response on as it came.
        if (forwardedCalls.length === calls.length) return route.fulfill({ response, body })
      }
    }

    const responses = await Promise.all(
      calls.map(async (call, index): Promise<JsonRpcResponse> => {
        const plan = plans[index]

        if (plan.kind === 'refuse') return jsonRpcError(call, plan.message)

        if (plan.kind === 'answer') {
          try {
            return jsonRpcResult(call, await plan.getResult())
          } catch (error) {
            return jsonRpcError(call, `Broadcast mock could not answer: ${error?.message}`)
          }
        }

        const forwarded = forwardedResponses.find((response) => response?.id === call.id)
        if (!forwarded) return jsonRpcError(call, 'Broadcast mock got no response to forward')
        if (plan.kind !== 'forward' || !plan.adjustResult || forwarded.result === undefined) {
          return forwarded
        }

        return { ...forwarded, result: plan.adjustResult(forwarded.result) }
      })
    )

    await route.fulfill({
      status: HTTP_STATUS_OK,
      headers: JSON_HEADERS,
      json: isBatch ? responses : responses[0]
    })
  }

  #planCall(call: JsonRpcCall, route: Route): CallPlan {
    const params = call.params ?? []

    switch (call.method) {
      case RPC_METHODS.sendRawTransaction:
        return { kind: 'answer', getResult: async () => this.#mockRawTransaction(params[0]) }

      case RPC_METHODS.sendUserOperation:
        return { kind: 'answer', getResult: async () => this.#mockUserOperation(params[0]) }

      case RPC_METHODS.getTransactionReceipt: {
        const transaction = this.#transactionsByHash.get(toLowerHash(params[0]))
        if (!transaction) return FORWARD
        if (transaction.isPending) return { kind: 'answer', getResult: async () => null }

        return { kind: 'answer', getResult: () => this.#getReceipt(transaction, route) }
      }

      case RPC_METHODS.getTransactionByHash: {
        const transaction = this.#transactionsByHash.get(toLowerHash(params[0]))
        const signedTransaction = transaction?.signedTransaction
        if (!transaction?.isPending || !signedTransaction) return FORWARD

        return {
          kind: 'answer',
          getResult: async () => toPendingTransactionResponse(signedTransaction)
        }
      }

      case RPC_METHODS.getUserOperationReceipt: {
        const transaction = this.#transactionsByUserOperationHash.get(toLowerHash(params[0]))
        if (!transaction) return FORWARD

        return {
          kind: 'answer',
          getResult: () => this.#getUserOperationReceipt(transaction, route)
        }
      }

      case RPC_METHODS.pimlicoGetUserOperationStatus:
      case RPC_METHODS.biconomyGetUserOperationStatus:
      case RPC_METHODS.getUserOperationByHash: {
        const transaction = this.#transactionsByUserOperationHash.get(toLowerHash(params[0]))
        if (!transaction) return FORWARD

        return {
          kind: 'answer',
          getResult: async () => {
            lastMockedConfirmationAt.set(this.#context, Date.now())
            return {
              status: PIMLICO_INCLUDED_STATUS,
              state: BICONOMY_CONFIRMED_STATE,
              entryPoint: ERC_4337_ENTRYPOINT,
              transactionHash: transaction.hash
            }
          }
        }
      }

      case RPC_METHODS.getTransactionCount: {
        const nonces = this.#getSentNonces(params[0], { onlyConfirmed: true })
        if (!nonces.length) return FORWARD

        // The chain never counts a mocked transaction, so count it here
        const nextNonce = BigInt(Math.max(...nonces) + 1)
        return {
          kind: 'forward',
          adjustResult: (result) =>
            toQuantity(BigInt(result as string) > nextNonce ? BigInt(result as string) : nextNonce)
        }
      }

      case RPC_METHODS.estimateGas: {
        const { from, nonce } = params[0] ?? {}
        const nonces = this.#getSentNonces(from)
        // A call after a mocked one of the same sender runs on a chain that misses the mocked
        // one, e.g. a swap whose approval never landed, so the chain cannot estimate it
        const isAfterMockedTransaction =
          !!nonces.length && nonce !== undefined && Number(nonce) > Math.min(...nonces)
        if (!isAfterMockedTransaction) return FORWARD

        return { kind: 'answer', getResult: async () => toQuantity(MOCKED_GAS_LIMIT) }
      }

      default:
        if (includesMarker(call.method, BROADCAST_METHOD_MARKERS)) {
          return { kind: 'block', description: `the JSON-RPC method ${call.method}` }
        }

        return FORWARD
    }
  }

  #mockRawTransaction(signedTransaction: string): string {
    const hash = keccak256(signedTransaction)
    const transaction = Transaction.from(signedTransaction)
    const from = transaction.from ?? ZeroAddress

    this.#transactionsByHash.set(hash.toLowerCase(), {
      hash,
      from,
      to: transaction.to ?? ZeroAddress,
      signedTransaction: transaction,
      isPending: this.#isHoldingTransactions
    })
    this.signedTransactions.push(transaction)
    this.answeredBroadcastCount += 1

    return hash
  }

  /**
   * The app takes the user operation hash the bundler returns as it is and never checks it, so
   * a hash of the request is enough to tell mocked user operations apart.
   */
  #mockUserOperation(userOperation: Record<string, string>): string {
    const userOperationHash = keccak256(toUtf8Bytes(JSON.stringify(userOperation)))
    const transaction: MockedTransaction = {
      hash: keccak256(userOperationHash),
      from: MOCKED_BUNDLER_ADDRESS,
      to: ERC_4337_ENTRYPOINT,
      isPending: false,
      userOperation: {
        hash: userOperationHash,
        sender: userOperation.sender,
        nonce: userOperation.nonce,
        paymaster: userOperation.paymaster ?? ZeroAddress
      }
    }

    this.#transactionsByHash.set(transaction.hash.toLowerCase(), transaction)
    this.#transactionsByUserOperationHash.set(userOperationHash.toLowerCase(), transaction)
    this.answeredBroadcastCount += 1

    return userOperationHash
  }

  async #resolveBlockNumber(transaction: MockedTransaction, route: Route): Promise<number> {
    if (transaction.blockNumber !== undefined) return transaction.blockNumber

    const response = await route.fetch({
      postData: JSON.stringify({
        jsonrpc: JSON_RPC_VERSION,
        id: BLOCK_NUMBER_REQUEST_ID,
        method: RPC_METHODS.blockNumber,
        params: []
      })
    })
    const { result } = await response.json()
    const blockNumber = Number(result)
    if (!Number.isSafeInteger(blockNumber)) {
      throw new Error(`the latest block number is invalid: ${result}`)
    }

    transaction.blockNumber = blockNumber
    return blockNumber
  }

  async #getReceipt(transaction: MockedTransaction, route: Route) {
    lastMockedConfirmationAt.set(this.#context, Date.now())
    const blockFields = {
      blockHash: ZeroHash,
      blockNumber: toQuantity(await this.#resolveBlockNumber(transaction, route)),
      transactionHash: transaction.hash,
      transactionIndex: toQuantity(0)
    }
    const { userOperation } = transaction
    // The app reads the success of a user operation from this event
    const logs = userOperation
      ? [
          {
            ...blockFields,
            address: ERC_4337_ENTRYPOINT,
            topics: [
              USER_OPERATION_EVENT_TOPIC,
              userOperation.hash,
              zeroPadValue(userOperation.sender, 32),
              zeroPadValue(userOperation.paymaster, 32)
            ],
            data: AbiCoder.defaultAbiCoder().encode(
              ['uint256', 'bool', 'uint256', 'uint256'],
              [userOperation.nonce, true, 0, 0]
            ),
            logIndex: toQuantity(0),
            removed: false
          }
        ]
      : []

    return {
      ...blockFields,
      from: transaction.from,
      to: transaction.to,
      contractAddress: null as string | null,
      cumulativeGasUsed: toQuantity(0),
      gasUsed: toQuantity(0),
      effectiveGasPrice: toQuantity(0),
      logs,
      logsBloom: null as string | null,
      status: RECEIPT_STATUS_SUCCESS,
      type: RECEIPT_TYPE_EIP1559
    }
  }

  async #getUserOperationReceipt(transaction: MockedTransaction, route: Route) {
    const receipt = await this.#getReceipt(transaction, route)

    return {
      userOpHash: transaction.userOperation!.hash,
      entryPoint: ERC_4337_ENTRYPOINT,
      sender: transaction.userOperation!.sender,
      nonce: transaction.userOperation!.nonce,
      paymaster: transaction.userOperation!.paymaster,
      actualGasCost: toQuantity(0),
      actualGasUsed: toQuantity(0),
      success: true,
      logs: receipt.logs,
      receipt
    }
  }
}

const activeMocks = new Map<BrowserContext, BroadcastMock>()

/**
 * Answers every broadcast of the app in `context` without letting it reach a chain, until
 * `stopBroadcastMocks` runs at the end of the test. It covers raw transactions
 * (`eth_sendRawTransaction`, used by a Basic Account, by an account paying for another and by
 * a 7702 delegation), user operations (`eth_sendUserOperation` to any bundler host, used by
 * Smart Accounts and Gas Tank payments) and the copy of each raw transaction the relayer gets
 * on `/v2/eoaSubmitTxn`. It confirms them through the receipt and user operation status calls
 * the app polls, so Activity shows them as confirmed. Every other request goes through as it
 * is, except any other request that looks like a broadcast: it is aborted, recorded and fails
 * the test. Resolves only once the mock has seen a request of the extension's background, and
 * throws when it sees none, so a test never signs while its broadcast could get past the mock.
 * Does nothing when a mock already runs in `context`.
 */
export const startBroadcastMock = async (context: BrowserContext, reason: string) => {
  if (activeMocks.has(context)) return

  const mock = new BroadcastMock(context)
  await mock.start()
  // Registered first, so the teardown removes the route also when the check below throws
  activeMocks.set(context, mock)
  reportMockedBroadcast(reason)
  await mock.waitForBackgroundRequest()
}

const getActiveMock = (context: BrowserContext) => {
  const mock = activeMocks.get(context)
  if (!mock) throw new Error('No broadcast mock runs, so the transaction may have been sent')

  return mock
}

/**
 * Makes the matching JSON-RPC calls of the app in `context` fail until the returned function runs,
 * or until the test ends. Throws when no broadcast mock runs there, see `startBroadcastMock`.
 */
export const failJsonRpcCalls = (context: BrowserContext, failure: JsonRpcFailure) =>
  getActiveMock(context).addFailure(failure)

/** How many transactions the mock in `context` accepted. A refused one does not count. */
export const getMockedBroadcastCount = (context: BrowserContext) =>
  getActiveMock(context).answeredBroadcastCount

/**
 * Keeps the raw transactions that the app in `context` sends from now on pending, until
 * `confirmMockedTransaction` runs for each. User operations are still confirmed at once.
 */
export const holdMockedTransactions = (context: BrowserContext) =>
  getActiveMock(context).holdTransactions()

/**
 * Confirms a pending transaction of `context` and drops the ones with the same sender and nonce.
 * Throws when the transaction is not pending.
 */
export const confirmMockedTransaction = (context: BrowserContext, transaction: Transaction) =>
  getActiveMock(context).confirmTransaction(transaction)

/** The last raw transaction that the app in `context` sent. Throws unless it sent `expectedCount` so far. */
export const getLastMockedTransaction = (context: BrowserContext, expectedCount: number) => {
  const { signedTransactions } = getActiveMock(context)
  const transaction = signedTransactions.at(-1)
  if (!transaction || signedTransactions.length !== expectedCount) {
    throw new Error(
      `The app sent ${signedTransactions.length} raw transactions instead of ${expectedCount}`
    )
  }

  return transaction
}

/** Throws when the mock in `context` blocked a request, or answered no broadcast after signing. */
export const expectBroadcastMocked = (context: BrowserContext) => {
  const mock = getActiveMock(context)

  if (mock.blockedRequests.length) {
    throw new Error(`The broadcast mock blocked ${mock.blockedRequests.join('; ')}`)
  }
  if (!mock.answeredBroadcastCount) {
    throw new Error(
      'The app reports the transaction as sent, but the broadcast mock did not see it. It may have reached a real network.'
    )
  }
}

/** Stops every broadcast mock and throws when one of them blocked a request. */
export const stopBroadcastMocks = async () => {
  const mocks = [...activeMocks.values()]
  activeMocks.clear()
  await Promise.all(mocks.map((mock) => mock.stop()))

  const blockedRequests = mocks.flatMap((mock) => mock.blockedRequests)
  if (blockedRequests.length) {
    throw new Error(`The broadcast mock blocked ${blockedRequests.join('; ')}`)
  }
}

/**
 * Waits until the wallet in `context` stops holding the nonces of the transactions the mock
 * confirmed. Activity holds them for `CONFIRMED_NONCE_SETTLE_MS` after the receipt, but the chain
 * never counted them, so a real transaction sent earlier would skip a nonce and never be mined.
 * Resolves at once when the mock confirmed nothing in `context`.
 */
export const waitForMockedNoncesToSettle = async (context: BrowserContext) => {
  const confirmedAt = lastMockedConfirmationAt.get(context)
  if (confirmedAt === undefined) return

  const remainingMs =
    confirmedAt + CONFIRMED_NONCE_SETTLE_MS + MOCKED_RECEIPT_READ_MARGIN_MS - Date.now()
  if (remainingMs <= 0) return

  console.warn(
    `⚠️ Waiting ${Math.ceil(remainingMs / 1000)} s until the wallet stops holding the nonce of a mocked transaction`
  )
  await new Promise((resolve) => {
    setTimeout(resolve, remainingMs)
  })
}

const getRealBroadcastMarkerPath = (testInfo: TestInfo, retry: number) =>
  join(testInfo.project.outputDir, REAL_BROADCAST_MARKERS_FOLDER, `${testInfo.testId}-${retry}`)

/** Records that the current attempt of the test is about to send a real transaction, so its retries know it. */
export const recordRealBroadcast = () => {
  const testInfo = test.info()
  const markerPath = getRealBroadcastMarkerPath(testInfo, testInfo.retry)
  mkdirSync(dirname(markerPath), { recursive: true })
  writeFileSync(markerPath, '')
}

/** Whether an earlier attempt of the current test may have sent a real transaction. */
export const hasEarlierRealBroadcast = () => {
  const testInfo = test.info()
  const earlierRetries = Array.from({ length: testInfo.retry }, (_, retry) => retry)
  return earlierRetries.some((retry) => existsSync(getRealBroadcastMarkerPath(testInfo, retry)))
}
