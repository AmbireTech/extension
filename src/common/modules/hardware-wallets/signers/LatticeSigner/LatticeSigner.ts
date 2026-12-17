import { hexlify, Signature, toBeHex, Transaction, TransactionLike } from 'ethers'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { Hex } from '@ambire-common/interfaces/hex'
import { HdExternalKey, KeystoreSignerInterface } from '@ambire-common/interfaces/keystore'
import { addHexPrefix } from '@ambire-common/utils/addHexPrefix'
import { getHDPathIndices } from '@ambire-common/utils/hdPath'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import { stripHexPrefix } from '@ambire-common/utils/stripHexPrefix'
import { withTimeout } from '@ambire-common/utils/with-timeout'
import LatticeController, {
  GridPlusSDKConstants,
  GridPlusSDKUtils,
  LatticeSignature,
  SIGNING_CANCELLED_MESSAGE
} from '@common/modules/hardware-wallets/controllers/LatticeController'
import {
  isLatticeRequestFailure,
  LATTICE_ERROR_MESSAGES,
  withRelayHint
} from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'

const NO_SIGNATURE_MESSAGE = 'Your Lattice1 did not return a signature. Please try again.'

/**
 * The error to show when a request to sign fails. One Ambire already explained (an
 * `ExternalSignerError`, e.g. cancelled by the user) is kept as it is, with whether to report
 * it. One the Lattice1 didn't answer gets a plain message (asking to check the user's own relay
 * at `customRelayUrl` too, when they have one), others keep theirs.
 */
const toSigningError = (
  error: any,
  fallbackMessage: string,
  customRelayUrl: string | null | undefined
) => {
  if (error instanceof ExternalSignerError) return error
  if (isLatticeRequestFailure(error))
    return new ExternalSignerError(withRelayHint(LATTICE_ERROR_MESSAGES.noAnswer, customRelayUrl))

  // An `error.err` message might come from the Lattice .sign() failure
  const errorMessage = error?.message || error?.err
  return new ExternalSignerError(errorMessage || fallbackMessage, {
    sendCrashReport: !errorMessage
  })
}

class LatticeSigner implements KeystoreSignerInterface {
  key: HdExternalKey & { isExternallyStored: boolean }

  controller: LatticeController | null = null

  /**
   * Set once signing with this signer is cancelled (see `signingCleanup`), so none of its
   * signatures reach the Lattice1, even one that hasn't started yet. A signer is created for one
   * signing, and the next one gets a new signer.
   */
  #isCancelled = false

  /** The signature in progress, see `#withSignature` */
  #signature: LatticeSignature | null = null

  constructor(_key: HdExternalKey) {
    this.key = { ..._key, isExternallyStored: true }
  }

  // TODO: the ExternalSignerController type is missing some properties from
  // type 'LatticeController', sync the types mismatch
  // @ts-ignore
  init(externalSignerController?: LatticeController) {
    if (!externalSignerController) {
      throw new ExternalSignerError('latticeSigner: externalSignerController not initialized', {
        sendCrashReport: true
      })
    }

    this.controller = externalSignerController
  }

  #prepareForSigning = async (signature: LatticeSignature) => {
    if (!this.controller)
      throw new ExternalSignerError(
        'Something went wrong when preparing Lattice1 to sign. Please try again or contact support if the problem persists.',
        {
          sendCrashReport: true
        }
      )

    if (!this.key)
      throw new ExternalSignerError(
        'Something went wrong when preparing Lattice1 to sign. Required information about the signing key was found missing. Please try again or contact Ambire support.',
        {
          sendCrashReport: true
        }
      )

    // When the Lattice1 isn't connected, waits for the user to connect it in the signing window
    await this.controller.unlockForSignature(signature)

    if (!this.controller.walletSDK)
      throw new ExternalSignerError(
        'Something went wrong when preparing Lattice1 to sign. Please try again or contact support if the problem persists.',
        {
          sendCrashReport: true
        }
      )
  }

  /**
   * Runs one signature with the Lattice1, from connecting it until the Lattice1 answers its
   * request. A cancel of this signer (see `signingCleanup`) stops only this signature, not another
   * one using the Lattice1 at the same time.
   */
  #withSignature = async <T>(sign: (signature: LatticeSignature) => Promise<T>): Promise<T> => {
    // Cancelled before it started, e.g. while the account state loaded
    if (this.#isCancelled) throw new ExternalSignerError(SIGNING_CANCELLED_MESSAGE)

    const signature = new LatticeSignature()
    this.#signature = signature
    try {
      await this.#prepareForSigning(signature)
      return await sign(signature)
    } finally {
      this.controller?.endSignature(signature)
      if (this.#signature === signature) this.#signature = null
    }
  }

  /**
   * Stops the signature of this signer, e.g. when signing is aborted: one waiting for the Lattice1
   * to connect fails, and one still being prepared never reaches it. Also one that hasn't started
   * yet. Other signatures using the Lattice1 go on.
   */
  async signingCleanup() {
    this.#isCancelled = true
    if (this.#signature) this.controller?.cancelSignature(this.#signature)
  }

  #checkFirmwareFor1559Support = async () => {
    const fwVersion = this.controller!.walletSDK!.getFwVersion()

    // EIP1559 and EIP2930 support was added to Lattice in firmware v0.11.0,
    // "general signing" was introduced in v0.14.0. In order to avoid supporting
    // legacy firmware, throw an error and prompt user to update.
    // Consensus: accept only firmware higher than 0.15.x
    if (fwVersion?.major === 0 && fwVersion?.minor <= 14) {
      throw new ExternalSignerError(
        'This action requires Lattice1 firmware v0.15.0 or later. Please update your device to the latest firmware and try again.'
      )
    }
  }

  #checkFirmwareFor7702Support = async () => {
    const fwVersion = this.controller!.walletSDK!.getFwVersion()

    // EIP-7702 support was added to Lattice in firmware v0.18.9
    const doesFirmwareSupports7702 =
      fwVersion.major < 0 ||
      (fwVersion.major === 0 &&
        (fwVersion.minor < 18 || (fwVersion.minor === 18 && fwVersion.fix < 9)))
    if (doesFirmwareSupports7702) {
      throw new ExternalSignerError(
        'This action requires EIP-7702 support, available in Lattice1 firmware v0.18.9 and later. Please update your device to the latest firmware and try again.'
      )
    }
  }

  /**
   * Checks if the key (address) the Lattice1 signed with is the same as the key
   * (address) address we expect. They could differ if the Lattice1 active wallet
   * is different than the one we expect.
   */
  #validateSigningKey = (signedWithAddr: string | null) => {
    // Missing address means the validation can't be done, skip it (should never happen)
    if (!signedWithAddr) return

    if (signedWithAddr !== this.key.addr) {
      throw new ExternalSignerError(
        `The key you signed with (${shortenAddress(
          signedWithAddr,
          13
        )}) is different than the key we expected (${shortenAddress(
          this.key.addr,
          13
        )}). You likely have different active wallet on your Lattice1 device.`,
        { sendCrashReport: false }
      )
    }
  }

  // Fetches the ABI decoder so the Lattice1 firmware can decode and display
  // calldata (function name + params) on the device screen. Falls back
  // gracefully — if the ABI can't be resolved the signing still proceeds.
  // NOTE: When migrating to the GridPlus functional API (sign()), remove this
  // method — that API calls fetchCalldataDecoder internally and passes the
  // decoder automatically when given a structured transaction object.
  #fetchCalldataDecoder = async (
    txData: string,
    txTo: string | undefined,
    txChainId: bigint
  ): Promise<Buffer | undefined> => {
    if (!txTo || !txData || txData.length <= 2) return undefined

    try {
      const fwVersion = this.controller!.walletSDK!.getFwVersion()
      const supportsRecursion = fwVersion.major > 0 || fwVersion.minor >= 16
      const { def } = await withTimeout(
        () =>
          GridPlusSDKUtils.fetchCalldataDecoder(txData, txTo, Number(txChainId), supportsRecursion),
        { timeoutMs: 10000 }
      )
      return def ?? undefined
    } catch {
      // Non-fatal — proceed without calldata decoding
      return undefined
    }
  }

  #validateKeyExistsInTheCurrentWallet = async () => {
    const foundIdx = await this.controller!._keyIdxInCurrentWallet(this.key)
    if (foundIdx === null) {
      throw new ExternalSignerError(
        `The key you signed with is different than the key we expected (${shortenAddress(
          this.key.addr,
          13
        )}). You likely have different active wallet on your Lattice1 device.`,
        { sendCrashReport: false }
      )
    }
  }

  signRawTransaction: KeystoreSignerInterface['signRawTransaction'] = async (txnRequest) =>
    this.#withSignature((signature) => this.#signRawTransaction(signature, txnRequest))

  #signRawTransaction = async (
    signature: LatticeSignature,
    txnRequest: Parameters<KeystoreSignerInterface['signRawTransaction']>[0]
  ) => {
    await this.#checkFirmwareFor1559Support()

    try {
      const signerPath = getHDPathIndices(this.key.meta.hdPathTemplate, this.key.meta.index)
      // In case `maxFeePerGas` is provided, treat as an EIP-1559 transaction,
      // since there's no other better way to distinguish between the two in here.
      const type = typeof txnRequest.maxFeePerGas === 'bigint' ? 2 : 0
      const unsignedTxn: TransactionLike = { ...txnRequest, type }

      const unsignedSerializedTxn = Transaction.from(unsignedTxn).unsignedSerialized as Hex
      const decoder = await this.#fetchCalldataDecoder(
        txnRequest.data,
        txnRequest.to,
        txnRequest.chainId
      )

      const res = await this.controller!.signOnDevice(signature, {
        // Prior to general signing, request data was sent to the device in
        // preformatted ways and was used to build the transaction in firmware.
        // GridPlus are phasing out this mechanism, for signing raw transactions
        // flip to using the "general signing" mechanism, instead of the legacy
        // one that was getting triggered by passing `currency: 'ETH'` flag.
        data: {
          signerPath,
          payload: unsignedSerializedTxn,
          curveType: GridPlusSDKConstants.SIGNING.CURVES.SECP256K1,
          hashType: GridPlusSDKConstants.SIGNING.HASHES.KECCAK256,
          encodingType: GridPlusSDKConstants.SIGNING.ENCODINGS.EVM,
          decoder
        }
      })

      // Ensure we got a signature back
      if (!res?.sig)
        throw new ExternalSignerError(NO_SIGNATURE_MESSAGE, {
          sendCrashReport: true
        })

      const txnSignature = Signature.from({
        r: hexlify(res.sig.r),
        s: hexlify(res.sig.s),
        v: Signature.getNormalizedV(Number(res.sig.v))
      })
      const signedTxn = Transaction.from({
        ...unsignedTxn,
        signature: txnSignature
      })

      await this.#validateSigningKey(signedTxn.from)

      return signedTxn.serialized
    } catch (error: any) {
      throw toSigningError(
        error,
        'Signing with your Lattice1 failed. Please try again.',
        this.controller?.customRelayUrl
      )
    }
  }

  signTypedData: KeystoreSignerInterface['signTypedData'] = async ({
    domain,
    types,
    message,
    primaryType
  }) => {
    if (!types.EIP712Domain) {
      throw new ExternalSignerError(
        'Unable to sign the message. Lattice1 supports signing EIP-712 type messages only.'
      )
    }

    return this._signMsgRequest({ domain, types, primaryType, message }, 'eip712')
  }

  signMessage: KeystoreSignerInterface['signMessage'] = async (hash) => {
    return this._signMsgRequest(hash, 'signPersonal')
  }

  async _signMsgRequest(payload: any, protocol: 'signPersonal' | 'eip712') {
    return this.#withSignature((signature) => this.#signMsgRequest(signature, payload, protocol))
  }

  #signMsgRequest = async (
    signature: LatticeSignature,
    payload: any,
    protocol: 'signPersonal' | 'eip712'
  ) => {
    const req = {
      currency: 'ETH_MSG' as const,
      data: {
        protocol,
        payload,
        signerPath: getHDPathIndices(this.key.meta.hdPathTemplate, this.key.meta.index),
        curveType: GridPlusSDKConstants.SIGNING.CURVES.SECP256K1,
        hashType: GridPlusSDKConstants.SIGNING.HASHES.KECCAK256
      }
    }

    const res = await this.controller!.signOnDevice(signature, req).catch((error: unknown) => {
      throw isLatticeRequestFailure(error)
        ? new ExternalSignerError(
            withRelayHint(LATTICE_ERROR_MESSAGES.noAnswer, this.controller?.customRelayUrl)
          )
        : error
    })
    if (!res.sig || typeof res.sig.v === 'undefined')
      throw new ExternalSignerError(
        'Required signature data was found missing. Please try again later or contact Ambire support.',
        { sendCrashReport: true }
      )

    // TODO: Figure out how to retrieve the signing key address from the
    // signature and then use the #validateSigningKey instead.
    await this.#validateKeyExistsInTheCurrentWallet()

    const strippedR = stripHexPrefix(res.sig.r)
    const strippedS = stripHexPrefix(res.sig.s)
    const strippedV = stripHexPrefix(toBeHex(Signature.getNormalizedV(res.sig.v)))
    return addHexPrefix(`${strippedR}${strippedS}${strippedV}`)
  }

  sign7702: KeystoreSignerInterface['sign7702'] = async (authorization) =>
    this.#withSignature((signature) => this.#sign7702(signature, authorization))

  #sign7702 = async (
    signature: LatticeSignature,
    { chainId, contract, nonce }: Parameters<KeystoreSignerInterface['sign7702']>[0]
  ) => {
    await this.#checkFirmwareFor7702Support()

    const signerPath = getHDPathIndices(this.key.meta.hdPathTemplate, this.key.meta.index)
    const { yParity, r, s } = await this.controller!.signAuthorization({
      signature,
      chainId,
      contract,
      nonce,
      signerPath
    })

    return { yParity, r, s }
  }

  signTransactionTypeFour: KeystoreSignerInterface['signTransactionTypeFour'] = async (params) =>
    this.#withSignature((signature) => this.#signTransactionTypeFour(signature, params))

  #signTransactionTypeFour = async (
    signature: LatticeSignature,
    { txnRequest, eip7702Auth }: Parameters<KeystoreSignerInterface['signTransactionTypeFour']>[0]
  ) => {
    await this.#checkFirmwareFor7702Support()

    try {
      const maxPriorityFeePerGas = txnRequest.maxPriorityFeePerGas ?? txnRequest.gasPrice
      const maxFeePerGas = txnRequest.maxFeePerGas ?? txnRequest.gasPrice
      const authorizationSignature = Signature.from({
        r: eip7702Auth.r,
        s: eip7702Auth.s,
        v: BigInt(eip7702Auth.v)
      })

      const finalTxnRequest = {
        ...txnRequest,
        maxPriorityFeePerGas: maxPriorityFeePerGas ? toBeHex(maxPriorityFeePerGas) : '0x',
        maxFeePerGas: maxFeePerGas ? toBeHex(maxFeePerGas) : '0x',
        authorizationList: [
          {
            address: eip7702Auth.address,
            nonce: BigInt(eip7702Auth.nonce),
            chainId: BigInt(eip7702Auth.chainId),
            signature: authorizationSignature
          }
        ]
      }

      // Serialize the transaction using ethers
      const unsignedTxn: TransactionLike = { ...finalTxnRequest, type: 4 }
      const unsignedSerializedTxn = Transaction.from(unsignedTxn).unsignedSerialized as Hex
      const signerPath = getHDPathIndices(this.key.meta.hdPathTemplate, this.key.meta.index)
      const decoder = await this.#fetchCalldataDecoder(
        txnRequest.data,
        txnRequest.to,
        txnRequest.chainId
      )

      const res = await this.controller!.signOnDevice(signature, {
        data: {
          signerPath,
          payload: unsignedSerializedTxn,
          curveType: GridPlusSDKConstants.SIGNING.CURVES.SECP256K1,
          hashType: GridPlusSDKConstants.SIGNING.HASHES.KECCAK256,
          encodingType: GridPlusSDKConstants.SIGNING.ENCODINGS.EIP7702_AUTH_LIST,
          decoder
        }
      })

      // Ensure we got a signature back
      if (!res?.sig)
        throw new ExternalSignerError(NO_SIGNATURE_MESSAGE, {
          sendCrashReport: true
        })

      const txnSignature = Signature.from({
        r: hexlify(res.sig.r),
        s: hexlify(res.sig.s),
        v: Signature.getNormalizedV(Number(res.sig.v))
      })
      const signedTxn = Transaction.from({
        ...unsignedTxn,
        signature: txnSignature
      })

      await this.#validateSigningKey(signedTxn.from)

      return signedTxn.serialized as Hex
    } catch (error: any) {
      throw toSigningError(
        error,
        'Signing the account upgrade with your Lattice1 failed. Please try again.',
        this.controller?.customRelayUrl
      )
    }
  }
}

export default LatticeSigner
