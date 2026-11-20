import crypto from 'crypto'
import { Client as GridPlusSDKClient, Constants as GridPlusSDKConstants, Utils } from 'gridplus-sdk'
// TODO: Remove when migrating away from the Client API to the GridPlus functional API
import { Hash } from 'ox'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { Hex } from '@ambire-common/interfaces/hex'
import { ExternalKey, ExternalSignerController } from '@ambire-common/interfaces/keystore'
// TODO: Remove when migrating away from the Client API to the GridPlus functional API
import { RLP } from '@ethereumjs/rlp'
import { browser } from '@web/constants/browserapi'
import { captureBackgroundException } from '@web/extension-services/background/CrashAnalytics'

import {
  LatticeSession,
  LatticeSessionStore,
  parseLatticeSession,
  serializeLatticeSession
} from './latticeSession'

export { GridPlusSDKConstants, Utils as GridPlusSDKUtils }

const LATTICE_APP_NAME = 'Ambire Wallet (browser)' // should be 6-23 characters
const LATTICE_MANAGER_URL = 'https://lattice.gridplus.io'
const LATTICE_BASE_URL = 'https://signing.gridpl.us'

const SDK_TIMEOUT = 120000
const CONNECT_TIMEOUT = 20000

type LatticeControllerOptions = {
  /** Keeps the session of the paired Lattice, so a restart doesn't ask the user again */
  sessionStore: LatticeSessionStore
}

class LatticeController implements ExternalSignerController {
  type = 'lattice'

  #sessionStore: LatticeSessionStore

  walletSDK?: GridPlusSDKClient | null

  creds: any

  unlockedAccount: any

  deviceId = ''

  // There is only one Grid+ device
  deviceModel = 'lattice1'

  constructor({ sessionStore }: LatticeControllerOptions) {
    this.#sessionStore = sessionStore
    this._resetDefaults()
  }

  // Determine if we have a connection to the Lattice and an existing wallet UID
  // against which to make requests.
  isUnlocked() {
    const activeWallet = this._getCurrentWalletUID()
    // If the current wallet UID is different, it means that 1) The device has
    // changed or 2) The Lattice device is currently unlocked with different
    // (seed) wallet - the device itself can hold one (seed) wallet, and the
    // SafeCard connected can hold another (seed) wallet. In case of a mismatch,
    // we need to reconnect to the Lattice (treat it as locked).
    const walletDetailsExist = !!activeWallet && !!this.deviceId
    const isSameWallet = walletDetailsExist && activeWallet === this.deviceId

    return isSameWallet && !!this.walletSDK
  }

  async unlock(
    _path: string,
    _expectedKeyOnThisPath?: string,
    shouldOpenLatticeConnectorInTab = false
  ) {
    // TODO: `_path` and `_expectedKeyOnThisPath` are not validated here,
    // figure out if they should.

    const wasUnlocked = this.isUnlocked()
    // After a restart, use the saved session instead of asking the user again
    if (!this.walletSDK) await this.#restoreSession()

    if (this.walletSDK) {
      // Even if unlocked, reconnect to the Lattice to ensure the correct wallet.
      // Otherwise, if the user has changed the active wallet, errors get thrown.
      const isPaired = await this._connect()
      if (isPaired) return wasUnlocked ? 'ALREADY_UNLOCKED' : 'JUST_UNLOCKED'

      // The Lattice no longer knows this session (e.g. Ambire was removed from its
      // Permissions), so it can't be used again. Connect from scratch below.
      await this.#forgetSession()
    }

    const creds: any = await this._getCreds(shouldOpenLatticeConnectorInTab)
    if (creds) {
      this.creds.deviceID = creds.deviceID
      this.creds.password = creds.password
      this.creds.endpoint = creds.endpoint || null
    }
    this._initSession()

    // The Lattice Connector pairs before returning the credentials, so not being paired
    // here means the pairing didn't finish
    const isPaired = await this._connect()
    if (!isPaired) {
      this._resetDefaults()
      throw new ExternalSignerError(
        'Your Lattice1 is not connected to Ambire yet. Please try again and finish connecting it.'
      )
    }

    await this.#saveSession()
    return 'JUST_UNLOCKED'
  }

  /**
   * Creates the SDK session from the saved one, if there is one. Nothing is sent to the
   * device here - `unlock` connects right after, which tells if the Lattice still knows it.
   */
  async #restoreSession() {
    let savedSession: string | null
    try {
      savedSession = await this.#sessionStore.get()
    } catch (error) {
      // Reported here, as the error shown to the user can't carry the original one
      captureBackgroundException(error)
      throw new ExternalSignerError(
        'Could not load your saved Lattice1 connection. Please try again or contact Ambire support.'
      )
    }
    if (!savedSession) return

    const session = parseLatticeSession(savedSession)
    if (!session) {
      captureBackgroundException(
        new Error('LatticeController: the saved Lattice session is not readable, removed it')
      )
      await this.#clearSavedSession()
      return
    }

    this.creds.deviceID = session.deviceId
    this.creds.endpoint = session.baseUrl
    this.walletSDK = new GridPlusSDKClient({
      name: session.appName,
      baseUrl: session.baseUrl,
      timeout: SDK_TIMEOUT,
      privKey: Buffer.from(session.privKey, 'hex'),
      skipRetryOnWrongWallet: true
    })
  }

  /**
   * Saves the session of the Lattice that was just connected. If saving fails, the user is
   * still connected, and only the next restart asks to connect again.
   */
  async #saveSession() {
    if (!this.walletSDK) return

    const session: LatticeSession = {
      deviceId: this.creds.deviceID,
      privKey: this._genSessionKey().toString('hex'),
      baseUrl: this.walletSDK.baseUrl,
      appName: LATTICE_APP_NAME
    }
    try {
      await this.#sessionStore.set(serializeLatticeSession(session))
    } catch (error) {
      captureBackgroundException(error)
    }
  }

  /** Drops the session, in memory and saved, so the next connect starts from scratch */
  async #forgetSession() {
    this._resetDefaults()
    await this.#clearSavedSession()
  }

  async #clearSavedSession() {
    try {
      await this.#sessionStore.clear()
    } catch (error) {
      // Not cleared, it will be tried again the next time it fails to connect
      captureBackgroundException(error)
    }
  }

  async signAuthorization({
    contract,
    chainId,
    nonce,
    signerPath
  }: {
    contract: Hex
    chainId: bigint
    nonce: bigint
    signerPath: number[]
  }): Promise<any> {
    if (!this.walletSDK)
      throw new ExternalSignerError('Lattice not connected', {
        sendCrashReport: true
      })

    const authAddress = contract
    const authChainId = chainId
    const authNonce = nonce

    // Preparing the EIP-7702 authorization payload is copied from the gridplus-sdk signAuthorization method:
    // {@link https://github.com/GridPlus/gridplus-sdk/blob/8e0b1f53d975fbd3e1daa9cf65b50db54926ad50/src/api/signing.ts#L119-L142)
    // TODO: Use directly their `signAuthorization` when migrating away from the Client API to the GridPlus functional API
    const MAGIC = Buffer.from([0x05]) // EIP-7702 magic byte
    const message = Buffer.concat([
      MAGIC,
      Buffer.from(RLP.encode([authChainId, authAddress, authNonce]))
    ])
    const payload = {
      signerPath,
      curveType: GridPlusSDKConstants.SIGNING.CURVES.SECP256K1,
      hashType: GridPlusSDKConstants.SIGNING.HASHES.KECCAK256,
      encodingType: GridPlusSDKConstants.SIGNING.ENCODINGS.EIP7702_AUTH,
      payload: message
    }

    try {
      const response = await this.walletSDK.sign({ data: payload })

      // Creating the signature components for the authorization is copied from the gridplus-sdk signAuthorization method:
      // https://github.com/GridPlus/gridplus-sdk/blob/8e0b1f53d975fbd3e1daa9cf65b50db54926ad50/src/api/signing.ts#L149-L171
      // TODO: Use directly their `signAuthorization` when migrating away from the Client API to the GridPlus functional API
      if (response.sig && (response as any).pubkey) {
        // Calculate the correct y-parity value using GridPlus SDK's utility
        const messageHash = Buffer.from(Hash.keccak256(message))
        const yParity = Utils.getYParity(messageHash, response.sig, (response as any).pubkey)

        // Handle both Buffer and string formats for r and s (copied from functional API)
        const rValue = Buffer.isBuffer(response.sig.r)
          ? `0x${response.sig.r.toString('hex')}`
          : response.sig.r
        const sValue = Buffer.isBuffer(response.sig.s)
          ? `0x${response.sig.s.toString('hex')}`
          : response.sig.s

        // Create a complete Authorization object with all required signature components
        const result = {
          address: authAddress,
          chainId: authChainId,
          nonce: authNonce,
          yParity: `0x${yParity.toString(16)}`, // Convert to hex string
          r: rValue,
          s: sValue,
          messageHash
        }

        return result
      }

      throw new Error(
        'Problem occurred when trying to create the signature components for the EIP-7702 authorization.'
      )
    } catch (error: any) {
      throw new ExternalSignerError(
        error?.message || 'Signing the EIP-7702 authorization failed.',
        {
          sendCrashReport: true
        }
      )
    }
  }

  _resetDefaults() {
    this.creds = {
      deviceID: null,
      password: null,
      endpoint: null
    }
    this.deviceId = ''
    this.walletSDK = null
  }

  async _openLatticeConnector(url: string, shouldOpenInTab: boolean) {
    try {
      if (shouldOpenInTab) {
        const tab = await browser.tabs.create({ url })
        return tab.id
      }

      const ref = await browser.windows.create({ url, type: 'popup' })
      return ref.tabs[0].id
    } catch (err) {
      throw new ExternalSignerError('Failed to open the Lattice Connector.', {
        sendCrashReport: true
      })
    }
  }

  async _findTabById(id) {
    const tabs = await browser.tabs.query({})
    return tabs.find((tab) => tab.id === id)
  }

  async _getCreds(shouldOpenLatticeConnectorInTab: boolean) {
    if (this._hasCreds()) return

    const url = `${LATTICE_MANAGER_URL}?keyring=${LATTICE_APP_NAME}&forceLogin=true`
    let listenInterval: ReturnType<typeof setInterval>

    const tabId = await this._openLatticeConnector(url, shouldOpenLatticeConnectorInTab)

    // Ugly workaround that listens for changes to the URL which contains
    // the Lattice Connector login info.
    // NOTE: This will only work if have `https://lattice.gridplus.io/*` (or wildcard)
    // host permissions in your manifest file and also `activeTab` permission.
    // TODO: Could maybe be achieved with a content script that sends a message
    // to the background script with the login data.
    const loginUrlParam = '&loginCache='
    return new Promise((resolve, reject) => {
      listenInterval = setInterval(async () => {
        try {
          const tab = await this._findTabById(tabId)
          if (!tab || !tab.url) {
            clearInterval(listenInterval)
            return reject(
              new ExternalSignerError('Closing the Lattice Connector interrupted the connection.')
            )
          }

          // If the tab we opened contains a new URL param
          const paramLoc = tab.url.indexOf(loginUrlParam)
          if (paramLoc < 0) return

          const dataLoc = paramLoc + loginUrlParam.length
          // Stop this interval
          clearInterval(listenInterval)
          // Parse the login data. It is a stringified JSON object
          // encoded as a base64 string.
          const credsString = Buffer.from(tab.url.slice(dataLoc), 'base64').toString()

          // Close the tab and return the credentials
          await browser.tabs.remove(tab.id)

          const creds = JSON.parse(credsString)
          if (!creds.deviceID || !creds.password) {
            return reject(new ExternalSignerError('Invalid credentials returned from Lattice.'))
          }

          resolve(creds)
        } catch (err) {
          clearInterval(listenInterval)
          reject(
            new ExternalSignerError('Failed to get login data from Lattice. Please try again.', {
              sendCrashReport: true
            })
          )
        }
      }, 500)
    })
  }

  // [re]connect to the Lattice. This should be done frequently to ensure
  // the expected wallet UID is still the one active in the Lattice.
  // This will handle SafeCard insertion/removal events.
  // Returns whether the Lattice is paired with this session.
  async _connect(): Promise<boolean> {
    if (!this.walletSDK)
      throw new ExternalSignerError(
        'Could not connect to the Lattice1 device. Please try again or contact Ambire support.',
        {
          sendCrashReport: true
        }
      )

    try {
      // Attempt to connect with a Lattice using a shorter timeout. If
      // the device is unplugged it will time out and we don't need to wait
      // 2 minutes for that to happen.
      this.walletSDK.timeout = CONNECT_TIMEOUT
      const isPaired: boolean = await this.walletSDK.connect(this.creds.deviceID)
      this.deviceId = this._getCurrentWalletUID()
      return isPaired
    } finally {
      // Reset to normal timeout no matter what
      this.walletSDK.timeout = SDK_TIMEOUT
    }
  }

  _initSession() {
    // Only the session key is used, never saved SDK state: wallets and firmware are
    // read fresh from the device on every connect (see `unlock`)
    this.walletSDK = new GridPlusSDKClient({
      name: LATTICE_APP_NAME,
      baseUrl: this.creds.endpoint || LATTICE_BASE_URL,
      timeout: SDK_TIMEOUT,
      privKey: this._genSessionKey(),
      skipRetryOnWrongWallet: true
    })
  }

  _hasCreds() {
    return this.creds.deviceID !== null && this.creds.password !== null
  }

  _genSessionKey() {
    if (!this._hasCreds())
      throw new ExternalSignerError('No credentials -- cannot create session key!', {
        sendCrashReport: true
      })
    const buf = Buffer.concat([
      Buffer.from(this.creds.password),
      Buffer.from(this.creds.deviceID),
      Buffer.from(LATTICE_APP_NAME)
    ])

    return crypto.createHash('sha256').update(buf).digest()
  }

  _getCurrentWalletUID() {
    if (!this.walletSDK) {
      return ''
    }
    const activeWallet = this.walletSDK.getActiveWallet()
    if (!activeWallet || !activeWallet.uid) {
      return ''
    }
    return activeWallet.uid.toString('hex')
  }

  async _keyIdxInCurrentWallet(key: ExternalKey) {
    // Get the last updated SDK wallet UID
    const activeWallet = this.walletSDK!.getActiveWallet()
    if (!activeWallet) await this._connect()

    const activeUID = activeWallet.uid.toString('hex')
    // If this is already the active wallet we don't need to make a request
    if (key.meta.deviceId === activeUID) {
      return key.meta!.index
    }
    return null
  }
}

export default LatticeController
