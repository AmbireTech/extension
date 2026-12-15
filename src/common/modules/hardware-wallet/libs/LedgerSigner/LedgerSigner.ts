import { Signature, toBeHex, Transaction, TransactionLike } from 'ethers'

import ExternalSignerError, { isRejectedOnDevice } from '@ambire-common/classes/ExternalSignerError'
import { Hex } from '@ambire-common/interfaces/hex'
import { HdExternalKey, KeystoreSignerInterface } from '@ambire-common/interfaces/keystore'
import { addHexPrefix } from '@ambire-common/utils/addHexPrefix'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import hexStringToUint8Array from '@ambire-common/utils/hexStringToUint8Array'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import { stripHexPrefix } from '@ambire-common/utils/stripHexPrefix'
import {
  LedgerControllerInterface,
  LedgerSignature
} from '@common/modules/hardware-wallet/interfaces/ledgerController'
import { getUnsignedTransaction } from '@common/modules/hardware-wallets/utils/getUnsignedTransaction'

class LedgerSigner implements KeystoreSignerInterface {
  key: HdExternalKey & { isExternallyStored: boolean }

  controller: LedgerControllerInterface | null = null

  constructor(_key: HdExternalKey) {
    this.key = { ..._key, isExternallyStored: true }
  }

  // TODO: the ExternalSignerController type is missing some properties from
  // type 'LedgerControllerInterface', sync the types mismatch
  // @ts-expect-error param is the concrete LedgerControllerInterface, not the interface
  init(externalDeviceController?: LedgerControllerInterface) {
    if (!externalDeviceController) {
      throw new ExternalSignerError('ledgerSigner: externalDeviceController not initialized', {
        sendCrashReport: true
      })
    }

    this.controller = externalDeviceController
  }

  #prepareForSigning = async () => {
    if (!this.controller) {
      throw new ExternalSignerError(
        'Something went wrong when preparing Ledger to sign. Please try again or contact support if the problem persists.',
        {
          sendCrashReport: true
        }
      )
    }

    const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
    await this.controller.unlock(path, this.key.addr)

    // After unlocking, SDK instance should always be present, double-check here
    if (!this.controller.walletSDK) {
      throw new ExternalSignerError(
        'Something went wrong when preparing Ledger to sign. Please try again or contact support if the problem persists.',
        {
          sendCrashReport: true
        }
      )
    }

    if (!this.controller.isUnlocked(path, this.key.addr)) throw this.#getWrongKeyError()
  }

  #getWrongKeyError() {
    return new ExternalSignerError(
      `The Ledger is unlocked, but with different seed or passphrase, because the address of the retrieved key is different than the key expected (${shortenAddress(
        this.key.addr,
        13
      )})`
    )
  }

  #normalizeSignature(rawSignature: LedgerSignature): string {
    const strippedR = stripHexPrefix(rawSignature.r)
    const strippedS = stripHexPrefix(rawSignature.s)
    return addHexPrefix(`${strippedR}${strippedS}${rawSignature.v.toString(16)}`)
  }

  signRawTransaction: KeystoreSignerInterface['signRawTransaction'] = async (txnRequest) => {
    await this.#prepareForSigning()

    try {
      const unsignedTxn = getUnsignedTransaction(txnRequest)
      const unsignedSerializedTxn = Transaction.from(unsignedTxn).unsignedSerialized
      const strippedTxn = stripHexPrefix(unsignedSerializedTxn)
      const transactionBytes = hexStringToUint8Array(strippedTxn)

      const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
      const res = await this.controller!.signTransaction(path, transactionBytes)

      const signature = Signature.from({
        r: res.r,
        s: res.s,
        v: Signature.getNormalizedV(res.v)
      })
      const signedSerializedTxn = Transaction.from({
        ...unsignedTxn,
        signature
      }).serialized

      return signedSerializedTxn
    } catch (e: any) {
      throw new ExternalSignerError(
        e?.message || 'ledgerSigner: singing failed for unknown reason',
        {
          // We don't want to send crash reports of expected errors. If the errors is
          // TypeError, RuntimeError, etc. - we want to send it.
          sendCrashReport: e instanceof ExternalSignerError ? e.sendCrashReport : true,
          isRejectedOnDevice: isRejectedOnDevice(e)
        }
      )
    }
  }

  signTypedData: KeystoreSignerInterface['signTypedData'] = async (signTypedData) => {
    await this.#prepareForSigning()

    try {
      const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
      const signature = await this.controller!.signTypedData({
        path,
        signTypedData
      })

      return this.#normalizeSignature(signature)
    } catch (e: any) {
      throw new ExternalSignerError(
        e?.message ||
          'Signing the typed data message failed. Please try again or contact Ambire support if issue persists.',
        {
          // We don't want to send crash reports of expected errors. If the errors is
          // TypeError, RuntimeError, etc. - we want to send it.
          sendCrashReport: e instanceof ExternalSignerError ? e.sendCrashReport : true,
          isRejectedOnDevice: isRejectedOnDevice(e)
        }
      )
    }
  }

  signMessage: KeystoreSignerInterface['signMessage'] = async (hex) => {
    if (!stripHexPrefix(hex)) {
      throw new ExternalSignerError(
        'Request for signing an empty message detected. Signing empty messages with Ambire is disallowed.'
      )
    }

    await this.#prepareForSigning()

    try {
      const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
      const signature = await this.controller!.signPersonalMessage(path, stripHexPrefix(hex))

      return this.#normalizeSignature(signature)
    } catch (e: any) {
      throw new ExternalSignerError(
        e?.message ||
          'Signing the message failed. Please try again or contact Ambire support if issue persists.',
        {
          // We don't want to send crash reports of expected errors. If the errors is
          // TypeError, RuntimeError, etc. - we want to send it.
          sendCrashReport: e instanceof ExternalSignerError ? e.sendCrashReport : true,
          isRejectedOnDevice: isRejectedOnDevice(e)
        }
      )
    }
  }

  sign7702: KeystoreSignerInterface['sign7702'] = async ({ chainId, contract, nonce }) => {
    // Intentionally skip #prepareForSigning() here: it unlocks via getAddress,
    // which opens the official Ethereum app. The 7702 delegation must instead be
    // signed by the sideloaded "Ambire Signer" app (a fork of the Ethereum app
    // that whitelists the Ambire delegator). controller.sign7702 inits the
    // session and opens Ambire Signer itself.
    if (!this.controller) {
      throw new ExternalSignerError(
        'Something went wrong when preparing Ledger to sign. Please try again or contact support if the problem persists.',
        { sendCrashReport: true }
      )
    }

    try {
      const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
      const signature = await this.controller.sign7702(path, chainId, contract, nonce)
      const v = Signature.getNormalizedV(signature.v)

      const yParity = v === 27 ? '0x00' : '0x01'
      return { r: signature.r as Hex, s: signature.s as Hex, yParity }
    } catch (e: any) {
      throw new ExternalSignerError(
        e?.message || 'ledgerSigner: singing failed for unknown reason',
        {
          // We don't want to send crash reports of expected errors. If the errors is
          // TypeError, RuntimeError, etc. - we want to send it.
          sendCrashReport: e instanceof ExternalSignerError ? e.sendCrashReport : true,
          isRejectedOnDevice: isRejectedOnDevice(e)
        }
      )
    }
  }

  signTransactionTypeFour: KeystoreSignerInterface['signTransactionTypeFour'] = async ({
    txnRequest,
    eip7702Auth
  }) => {
    // Intentionally skip #prepareForSigning() here, as in sign7702: it unlocks
    // via getAddress, which opens the official Ethereum app between the 7702
    // authorization and this txn, both signed in "Ambire Signer". The key is
    // checked below instead, against the signer recovered from the signed txn.
    if (!this.controller) {
      throw new ExternalSignerError(
        'Something went wrong when preparing Ledger to sign. Please try again or contact support if the problem persists.',
        { sendCrashReport: true }
      )
    }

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
      const unsignedSerializedTxn = Transaction.from(unsignedTxn).unsignedSerialized
      const strippedTxn = stripHexPrefix(unsignedSerializedTxn)
      const transactionBytes = hexStringToUint8Array(strippedTxn)

      const path = getHdPathFromTemplate(this.key.meta.hdPathTemplate, this.key.meta.index)
      const res = await this.controller.signTransactionTypeFour(path, transactionBytes)

      const signature = Signature.from({
        r: res.r,
        s: res.s,
        v: Signature.getNormalizedV(res.v)
      })
      const signedTxn = Transaction.from({
        ...unsignedTxn,
        signature
      })
      if (signedTxn.from?.toLowerCase() !== this.key.addr.toLowerCase())
        throw this.#getWrongKeyError()

      return signedTxn.serialized as Hex
    } catch (e: any) {
      throw new ExternalSignerError(
        e?.message || 'ledgerSigner: singing failed for unknown reason',
        {
          // We don't want to send crash reports of expected errors. If the errors is
          // TypeError, RuntimeError, etc. - we want to send it.
          sendCrashReport: e instanceof ExternalSignerError ? e.sendCrashReport : true,
          isRejectedOnDevice: isRejectedOnDevice(e)
        }
      )
    }
  }

  async signingCleanup() {
    await this.controller?.signingCleanup()
  }
}

export default LedgerSigner
