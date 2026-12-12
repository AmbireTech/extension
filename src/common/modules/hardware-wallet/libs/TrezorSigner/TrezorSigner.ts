import { Signature, toBeHex, Transaction } from 'ethers'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { HARDWARE_WALLET_DEVICE_NAMES } from '@ambire-common/consts/hardwareWallets'
import {
  BIP44_LEDGER_DERIVATION_TEMPLATE,
  SMART_ACCOUNT_SIGNER_KEY_DERIVATION_OFFSET
} from '@ambire-common/consts/derivation'
import {
  ExternalSignerController,
  HdExternalKey,
  KeystoreSignerInterface
} from '@ambire-common/interfaces/keystore'
import { TypedMessageUserRequest } from '@ambire-common/interfaces/userRequest'
import {
  getMessageFromTrezorErrorCode,
  getTrezorErrorMessageFromPayload,
  normalizeTrezorMessage,
  TREZOR_ACTION_CANCELLED_CODE
} from '@ambire-common/libs/trezor/trezor'
import { addHexPrefix } from '@ambire-common/utils/addHexPrefix'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import { stripHexPrefix } from '@ambire-common/utils/stripHexPrefix'
import wait from '@ambire-common/utils/wait'
import { TREZOR_SUITE_CANCELLED_MESSAGE } from '@common/modules/hardware-wallet/constants/trezor'
import { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'
import transformTypedData from '@trezor/connect-plugin-ethereum'
import type { EthereumTransaction, EthereumTransactionEIP1559 } from '@trezor/connect/lib/types'

const DELAY_BETWEEN_POPUPS = 1000
const HYPER_EVM_CHAIN_ID = 999n

/** Whether the failed request is the user rejecting it on the device, or in Trezor Suite on mobile */
const isRejectedByUser = (failurePayload: any) =>
  failurePayload?.code === TREZOR_ACTION_CANCELLED_CODE ||
  getTrezorErrorMessageFromPayload(failurePayload) === TREZOR_SUITE_CANCELLED_MESSAGE

/**
 * This is necessary to avoid popup collision between the unlock & sign Trezor popups.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const delayBetweenPopupsIfNeeded = (status: 'JUST_UNLOCKED' | 'ALREADY_UNLOCKED') =>
  wait(status === 'JUST_UNLOCKED' ? DELAY_BETWEEN_POPUPS : 0)

/**
 * This is necessary to avoid popup collision between signing multiple times in
 * a row or between signing a message and then a raw transaction.
 */
const delayBetweenStarting = () => wait(DELAY_BETWEEN_POPUPS)

/**
 * Signs for the `trezor` keys, through Trezor Connect. The `ambire` keys (the Ambire Ice, a device that
 * runs Trezor's firmware) are signed for the same way, by `AmbireIceSigner`, which extends it.
 */
class TrezorSigner implements KeystoreSignerInterface {
  key: HdExternalKey & { isExternallyStored: boolean }

  /** The controller the last request went through, see `selectController` */
  controller: TrezorControllerInterface | null = null

  /** The controller of the key's type, given by the keystore */
  #keyTypeController: TrezorControllerInterface | null = null

  /** "Trezor" or "Ambire Ice", for the messages to the user */
  #deviceName: string

  constructor(_key: HdExternalKey) {
    this.key = { ..._key, isExternallyStored: true }
    this.#deviceName = HARDWARE_WALLET_DEVICE_NAMES[_key.type]
  }

  init(externalDeviceController?: ExternalSignerController) {
    if (!externalDeviceController) {
      throw new ExternalSignerError('trezorSigner: externalDeviceController not initialized', {
        sendCrashReport: true
      })
    }

    // TODO: Figure out a better approach than to cast the controller type
    this.#keyTypeController = externalDeviceController as TrezorControllerInterface
    this.controller = this.#keyTypeController
  }

  /**
   * Picks the controller each signing goes through, given the key type's. By default that one;
   * a subclass can send the request to another device that holds the key.
   */
  protected async selectController(
    keyTypeController: TrezorControllerInterface
  ): Promise<TrezorControllerInterface> {
    return keyTypeController
  }

  /**
   * Runs before every request to the device. Trezor Connect opens a popup for each one, and
   * popups opened right after each other collide, so it waits a bit first.
   */
  protected waitBeforeDeviceRequest() {
    return delayBetweenStarting()
  }

  #prepareForSigning = async () => {
    if (!this.#keyTypeController) {
      throw new ExternalSignerError(
        `Something went wrong when preparing ${this.#deviceName} to sign. Please try again or contact support if the problem persists.`,
        {
          sendCrashReport: true
        }
      )
    }

    this.controller = await this.selectController(this.#keyTypeController)
    await this.controller.initialLoadPromise
    if (!this.controller.isInitiated || !this.controller.walletSDK) {
      throw new ExternalSignerError(
        `Something went wrong when preparing ${this.#deviceName} to sign. Please try restarting your browser or contact support if the problem persists.`,
        {
          sendCrashReport: true
        }
      )
    }

    await this.waitBeforeDeviceRequest()

    // The process of "unlocking" Trezor is not necessary, since the Trezor SDK
    // itself handles the unlocking process internally (when a method is called).
    // The unlock was used only to determine if the Trezor is unlocked with the
    // correct seed and passphrase in advance (before signing). This was useful,
    // but the drawback is that for every signing, two separate Trezor popups
    // had to appear for the user (one for unlock and one for sign).
    // So to reduce this Trezor popup hell and to prioritize having less steps for
    // the user, since v4.9.0, skip the unlocking part and do the check if the
    // Trezor was unlocked with the correct seed and passphrase after signing
    // via the `#validateSigningKey` method.
    // const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
    // const status = await this.controller.unlock(path, this.key.addr)
    // await delayBetweenPopupsIfNeeded(status)
    // if (!this.controller.isUnlocked(path, this.key.addr)) {
    //   throw new ExternalSignerError(
    //     `The Trezor is unlocked, but with different seed or passphrase, because the address of the retrieved key is different than the key expected (${this.key.addr})`
    //   )
    // }
  }

  /**
   * Checks if the key (address) the Trezor signed with is the same as the key
   * (address) address we expect. They could differ if the Trezor was unlocked
   * with a different passphrase or seed.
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
        )}). You likely unlocked your ${this.#deviceName} with different passphrase or the ${this.#deviceName} you connected has a different seed.`,
        { sendCrashReport: false }
      )
    }
  }

  #isLedgerLiveSmartAccountSigningPath = () =>
    this.key.meta.hdPathTemplate === BIP44_LEDGER_DERIVATION_TEMPLATE &&
    this.key.meta.index >= SMART_ACCOUNT_SIGNER_KEY_DERIVATION_OFFSET

  #isHyperEvmChain = (chainId?: bigint | number | string | null) => {
    try {
      return chainId != null && BigInt(chainId) === HYPER_EVM_CHAIN_ID
    } catch {
      return false
    }
  }

  async #withNormalizedError<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation()
    } catch (error: any) {
      throw new ExternalSignerError(normalizeTrezorMessage(error?.message, this.#deviceName))
    }
  }

  signRawTransaction: KeystoreSignerInterface['signRawTransaction'] = async (txnRequest) => {
    if (typeof txnRequest.value === 'undefined') {
      throw new ExternalSignerError('trezorSigner: missing value in transaction request', {
        sendCrashReport: true
      })
    }

    await this.#prepareForSigning()

    // In case `maxFeePerGas` is provided, treat as an EIP-1559 transaction,
    // since there's no other better way to distinguish between the two in here.
    // Note: Trezor doesn't support EIP-2930 yet (type `1`).
    const type = typeof txnRequest.maxFeePerGas === 'bigint' ? 2 : 0

    type UnsignedTxnType = typeof type extends 2 ? EthereumTransactionEIP1559 : EthereumTransaction
    // Note: Trezor auto-detects the transaction `type`, based on the txn params
    const unsignedTxn: UnsignedTxnType = {
      ...txnRequest,
      // The incoming `txnRequest` param types mismatch the Trezor expected ones,
      // so normalize the types before passing them to the Trezor API
      value: toBeHex(txnRequest.value),
      gasLimit: toBeHex(txnRequest.gasLimit),
      // @ts-ignore since Trezor auto-detects the transaction `type`, based on
      // the txn params, it's fine to pass undefined when the type is `2` (EIP-1559)
      gasPrice: typeof txnRequest.gasPrice === 'bigint' ? toBeHex(txnRequest.gasPrice) : undefined,
      // @ts-ignore since Trezor auto-detects the transaction `type`, based on
      // the txn params, it's fine to pass undefined when the type is `0` (legacy)
      maxFeePerGas:
        typeof txnRequest.maxFeePerGas === 'bigint' ? toBeHex(txnRequest.maxFeePerGas) : undefined,
      // @ts-ignore since Trezor auto-detects the transaction `type`, based on
      // the txn params, it's fine to pass undefined when the type is `0` (legacy)
      maxPriorityFeePerGas:
        typeof txnRequest.maxPriorityFeePerGas === 'bigint'
          ? toBeHex(txnRequest.maxPriorityFeePerGas)
          : undefined,
      nonce: toBeHex(txnRequest.nonce),
      chainId: Number(txnRequest.chainId), // assuming the value is a BigInt within the safe integer range
      to: txnRequest.to !== undefined ? txnRequest.to : null
    }

    const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
    const res = await this.#withNormalizedError(() =>
      this.controller!.walletSDK.ethereumSignTransaction({
        path,
        transaction: unsignedTxn
      })
    )

    if (!res.success)
      throw new ExternalSignerError(
        // @TODO: Implement a mechanism that reports the error if it's not humanized
        getMessageFromTrezorErrorCode(
          res.payload?.code,
          getTrezorErrorMessageFromPayload(res.payload),
          {
            isLedgerLiveSmartAccountForbiddenPath: this.#isLedgerLiveSmartAccountSigningPath(),
            isHyperEvmForbiddenPath: this.#isHyperEvmChain(txnRequest.chainId),
            deviceName: this.#deviceName
          }
        ),
        { isRejectedOnDevice: isRejectedByUser(res.payload) }
      )

    try {
      const signature = Signature.from({
        r: res.payload.r,
        s: res.payload.s,
        v: Signature.getNormalizedV(res.payload.v)
      })
      const signedTxn = Transaction.from({
        ...unsignedTxn,
        signature,
        // The nonce type of the normalized `unsignedTransaction` compatible
        // with Trezor  mismatches the EthersJS supported type, so fallback to
        // the nonce incoming from the `txnRequest` param
        nonce: txnRequest.nonce,
        type
      })

      // Use the `from` address from the `txnRequest` param, since the Trezor
      // SDK response does not include the signing `address` in its `res`.
      this.#validateSigningKey(signedTxn.from)

      return signedTxn.serialized
    } catch (error: any) {
      throw new ExternalSignerError(
        error?.message ||
          'Signing failed for unknown reason. Please try again later or contact support if the problem persists.',
        {
          sendCrashReport: true
        }
      )
    }
  }

  signTypedData: KeystoreSignerInterface['signTypedData'] = async ({
    domain: _domain,
    types: _types,
    message,
    primaryType: _primaryType
  }: TypedMessageUserRequest['meta']['params']) => {
    await this.#prepareForSigning()

    const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
    // Normalize the types to match the Trezor expected types
    const types = { ..._types, EIP712Domain: _types.EIP712Domain ?? [] }
    // Normalize the domain object to match the expected Trezor's domain object
    const domain = {
      name: _domain.name ?? undefined,
      version: _domain.version ?? undefined,
      chainId: _domain.chainId ? Number(_domain.chainId) : undefined,
      verifyingContract: _domain.verifyingContract ?? undefined,
      // Cast to ArrayBuffer, because of a type mismatch. Trying to convert an incoming string
      // to ArrayBuffer breaks the Trezor SDK (new TextEncoder().encode(_domain.salt).buffer),
      // so leaving it as is because this is getting handled all right.
      salt: (_domain.salt ?? undefined) as ArrayBuffer | undefined
    }
    // Cast to being key of the normalized types, TS doesn't catch this automatically
    const primaryType = _primaryType as keyof typeof types

    const dataWithHashes = transformTypedData(
      { domain, types, message, primaryType },
      true // Only v4 of typed data signing is supported by `transformTypedData`
    )

    const { domain_separator_hash, message_hash } = dataWithHashes
    const res = await this.#withNormalizedError(() =>
      this.controller!.walletSDK.ethereumSignTypedData({
        path,
        data: { types, message, domain, primaryType },
        metamask_v4_compat: true,
        // Trezor 1 only supports blindly signing hashes
        domain_separator_hash: domain_separator_hash ?? undefined,
        message_hash: message_hash ?? undefined
      })
    )

    if (!res.success)
      throw new ExternalSignerError(
        // @TODO: Implement a mechanism that reports the error if it's not humanized
        getMessageFromTrezorErrorCode(
          res.payload?.code,
          getTrezorErrorMessageFromPayload(res.payload),
          {
            isLedgerLiveSmartAccountForbiddenPath: this.#isLedgerLiveSmartAccountSigningPath(),
            isHyperEvmForbiddenPath: this.#isHyperEvmChain(_domain.chainId),
            deviceName: this.#deviceName
          }
        ),
        { isRejectedOnDevice: isRejectedByUser(res.payload) }
      )

    this.#validateSigningKey(res.payload.address)

    return res.payload.signature
  }

  signMessage: KeystoreSignerInterface['signMessage'] = async (hex) => {
    await this.#prepareForSigning()

    const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
    const res = await this.#withNormalizedError(() =>
      this.controller!.walletSDK.ethereumSignMessage({
        path,
        message: stripHexPrefix(hex),
        hex: true
      })
    )

    if (!res.success)
      throw new ExternalSignerError(
        getMessageFromTrezorErrorCode(
          res.payload?.code,
          getTrezorErrorMessageFromPayload(res.payload),
          {
            isLedgerLiveSmartAccountForbiddenPath: this.#isLedgerLiveSmartAccountSigningPath(),
            deviceName: this.#deviceName
          }
        ),
        {
          sendCrashReport: true,
          isRejectedOnDevice: isRejectedByUser(res.payload)
        }
      )

    this.#validateSigningKey(res.payload.address)

    return addHexPrefix(res.payload.signature)
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  sign7702: KeystoreSignerInterface['sign7702'] = ({ chainId, contract, nonce }) => {
    throw new Error('not support', { cause: contract })
  }

  signTransactionTypeFour: KeystoreSignerInterface['signTransactionTypeFour'] = ({
    txnRequest,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    eip7702Auth
  }) => {
    throw new Error('not supported', { cause: txnRequest })
  }

  async signingCleanup() {
    await this.controller?.signingCleanup()
  }
}

export default TrezorSigner
