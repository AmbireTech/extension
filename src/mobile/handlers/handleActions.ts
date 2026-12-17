import { getSessionConnectionSource, getSessionId, Session } from '@ambire-common/classes/session'
import { MainController } from '@ambire-common/controllers/main/main'
import { IEventEmitterRegistryController } from '@ambire-common/interfaces/eventEmitter'
import { getDappIdFromUrl, getNormalizedHostnameFromUrl } from '@ambire-common/libs/dapps/helpers'
import LedgerKeyIterator from '@common/modules/hardware-wallet/libs/ledgerKeyIterator'
import TrezorKeyIterator from '@common/modules/hardware-wallet/libs/trezorKeyIterator'
import LatticeKeyIterator from '@common/modules/hardware-wallets/libs/latticeKeyIterator'
import NfcKeyIterator from '@common/modules/hardware-wallets/libs/nfcKeyIterator'
import QrKeyIterator from '@common/modules/hardware-wallets/libs/qrKeyIterator'
import handleProviderRequests from '@common/modules/provider/handleProviderRequests'
import { Action, MethodAction } from '@common/types/actions'
import {
  approveWalletConnectSession,
  approveWcAuthenticate,
  prepareWcAuthenticate,
  rejectWalletConnectSession,
  rejectWcAuthenticate,
  respondToWalletConnectRequest,
  terminateWcSession
} from '@mobile/modules/wallet-connect/services/walletConnectService'
import { createWcBridgeMessenger } from '@mobile/modules/wallet-connect/services/wcBridgeMessenger'
import { getWcTabIdFromTopic } from '@mobile/modules/wallet-connect/utils'
import { mobileMessenger } from '@mobile/modules/webview/mobileMessenger'
import {
  buildStateForFE,
  queueCtrlStateIfBootPhaseDeferred,
  setBootPhase,
  setSubscribedControllers,
  setTransitionInFlight
} from '@mobile/services/controllerHost/bootPhase'
import { emitCtrlUpdate, emitToDappWebView } from '@mobile/services/controllerHost/uiEvents'
import { ethErrors } from 'eth-rpc-errors'

/**
 * WC dapps switch between the session's approved chains locally and only stamp the target chain
 * on each request, so align the dapp's chain with it - otherwise the request lands on the old one.
 */
const syncWcDappChainId = (mainCtrl: MainController, dappId: string, chainId: number) => {
  const dapp = mainCtrl.dapps.getDapp(dappId)
  if (!dapp || dapp.chainId === chainId) return

  const isNetworkEnabled = mainCtrl.networks.networks.some((n) => Number(n.chainId) === chainId)
  if (!isNetworkEnabled) {
    throw ethErrors.provider.custom({
      code: 4902,
      message: 'This network is not enabled in Ambire. Enable it in the wallet and try again.'
    })
  }

  mainCtrl.dapps.updateDapp(dappId, { chainId })
}

let autoLoginRevokeQueue: Promise<void> = Promise.resolve()

/**
 * Revokes an app's auto-login policies once every earlier revoke has finished. Their `withStatus`
 * lock drops a call made while another runs, so of two apps disconnected at once one kept them.
 */
const revokeAutoLoginPolicies = (mainCtrl: MainController, dappUrl: string) => {
  const revoke = autoLoginRevokeQueue.then(() =>
    mainCtrl.autoLogin.revokeAllPoliciesForDomain(dappUrl)
  )
  // The caller gets the error through `revoke`; the queue itself must keep going
  autoLoginRevokeQueue = revoke.catch(() => {})
  return revoke
}

/**
 * Drops an ended WalletConnect session and, once the app has no connection left, its auto-login
 * policies - the same as disconnecting the app.
 */
const forgetWcSession = async (mainCtrl: MainController, wcTopic: string) => {
  const session = mainCtrl.dapps.getDappSessionByWcTopic(wcTopic)
  mainCtrl.dapps.disconnectWcSessionByTopic(wcTopic)

  if (session && !mainCtrl.dapps.hasPermission(session.id)) {
    await revokeAutoLoginPolicies(mainCtrl, session.origin)
  }
}

export const handleActions = async (
  action: MethodAction | Action,
  {
    eventEmitterRegistry,
    mainCtrl,
    dispatch
  }: {
    eventEmitterRegistry: IEventEmitterRegistryController
    mainCtrl: MainController
    dispatch: (action: MethodAction | Action, windowId?: number, raw?: boolean) => void
  }
) => {
  // @ts-ignore
  const { type, params } = action
  switch (type) {
    case 'method': {
      const { ctrlName, method, args } = params

      const ctrl = eventEmitterRegistry.values().find((c) => c.name === ctrlName) as any

      if (!ctrl) {
        console.error(`handleAction: Controller ${ctrlName} not found`)

        return
      }

      if (ctrl && typeof ctrl[method] === 'function') {
        await ctrl[method](...args)
      }
      break
    }

    case 'INIT_CONTROLLER_STATE': {
      const ctrl = eventEmitterRegistry.values().find((c) => c.name === params.controller)

      emitCtrlUpdate(params.controller, ctrl ? buildStateForFE(params.controller, ctrl) : null)

      break
    }

    case 'INIT_ALL_CONTROLLERS': {
      params.controllers.forEach((ctrlName: string) => {
        const ctrl = eventEmitterRegistry.values().find((c) => c.name === ctrlName)

        if (!ctrl) {
          emitCtrlUpdate(ctrlName, null)
          return
        }

        if (queueCtrlStateIfBootPhaseDeferred(ctrlName, ctrl)) return

        emitCtrlUpdate(ctrlName, buildStateForFE(ctrlName, ctrl))
      })
      break
    }

    case 'UPDATE_UI_VIEW_ROUTE': {
      mainCtrl.ui.updateView(params.id, {
        currentRoute: params.route,
        searchParams: params.searchParams
      })
      break
    }

    case 'SET_VIEW_FOCUS': {
      if (!params.id) return
      mainCtrl.ui.emitViewFocus(params.id)
      break
    }

    case 'SYNC_VIEW_ROUTE': {
      if (!params.id) return

      // The app is asking because it still has nothing on screen, which means the navigation sent
      // when the view registered never arrived.
      await mainCtrl.ui.syncViewRoute(params.id, { isInitialNavigation: true })
      break
    }

    case 'SET_BOOT_PHASE': {
      setBootPhase(params.phase)
      break
    }

    case 'SET_TRANSITION_STATE': {
      setTransitionInFlight(!!params.isInFlight)
      break
    }

    case 'SET_SUBSCRIBED_CONTROLLERS': {
      setSubscribedControllers(params.controllers)
      break
    }

    case 'INIT_DEFERRED_CONTROLLERS': {
      void mainCtrl.phishing.init()
      setTimeout(() => {
        // Before the load, so the load brings the catalog. Without it neither the catalog nor the
        // trending tokens are downloaded, e.g. when a WalletConnect session loads the stored apps
        // first.
        mainCtrl.dapps.startExploreDownloads()
        void mainCtrl.dapps.init()
      }, 0)
      console.log(
        'handleActions: INIT_DEFERRED_CONTROLLERS dispatched, dapp catalog and phishing lists initialized'
      )
      break
    }

    case 'WINDOW_REMOVED': {
      mainCtrl.ui.window.event.emit('windowRemoved', params.id)
      break
    }

    case 'MAIN_CONTROLLER_HANDLE_SIGN_MESSAGE': {
      mainCtrl.signMessage.setSigners(params.signers)
      return await mainCtrl.handleSignMessage()
    }

    case 'ADDRESS_BOOK_CONTROLLER_ADD_CONTACT': {
      await mainCtrl.addressBook.addContact(params.name, params.address)
      await mainCtrl.transfer.checkIsRecipientAddressUnknown()

      return
    }

    // Renames a contact, or the account itself when the address is one of the wallet's
    case 'ADDRESS_BOOK_CONTROLLER_RENAME_CONTACT': {
      const { address, newName } = params

      const account = mainCtrl.accounts.accounts.find(
        ({ addr }) => addr.toLowerCase() === address.toLowerCase()
      )

      if (!account) {
        await mainCtrl.addressBook.renameManuallyAddedContact(address, newName)
        return
      }

      await mainCtrl.accounts.updateAccountPreferences([
        {
          addr: address,
          preferences: {
            pfp: account.preferences.pfp,
            label: newName
          }
        }
      ])
      // The account's contact is derived from its name, which the address book doesn't watch
      return await mainCtrl.addressBook.forceEmitUpdate()
    }

    case 'DAPPS_CONTROLLER_DISCONNECT_DAPP': {
      const wcTopicsToTerminate = (Object.values(mainCtrl.dapps.dappSessions) as Session[])
        .filter(
          (s) =>
            s.id === params.id &&
            !!s.wcTopic &&
            (!params.source || getSessionConnectionSource(s) === params.source)
        )
        .map((s) => s.wcTopic as string)

      if (params.source) {
        await mainCtrl.dapps.disconnectDappSource(params.id, params.source)
      } else {
        await mainCtrl.dapps.broadcastDappSessionEvent('disconnect', undefined, params.id)
        mainCtrl.dapps.updateDapp(params.id, {
          connectedSources: [],
          isConnected: false
        })
      }

      for (const topic of wcTopicsToTerminate) {
        await terminateWcSession(topic)
      }

      // Auto-login policies are domain-wide (not per-source), so only revoke when
      // every source is gone — otherwise the surviving channel loses its SIWE state.
      const stillConnected = mainCtrl.dapps.hasPermission(params.id)
      if (!stillConnected) {
        await revokeAutoLoginPolicies(mainCtrl, params.url)
      }

      break
    }

    case 'DISCONNECT_WC_SESSION': {
      // The wallet ending a session gets no `session_delete` back, so drop it here
      await forgetWcSession(mainCtrl, params.topic)
      await terminateWcSession(params.topic)
      break
    }

    case 'WC_SESSION_ENDED': {
      await forgetWcSession(mainCtrl, params.topic)
      break
    }

    case 'DAPPS_CONTROLLER_DISCONNECT_ALL_DAPPS': {
      // Capture the WC topics up front — broadcasting `disconnect` tears down the WC sessions,
      // so they'd be gone by the time `disconnectAllDapps` returns.
      const wcTopicsToTerminate = (Object.values(mainCtrl.dapps.dappSessions) as Session[])
        .filter(
          (s) => !!s.wcTopic && (!params.source || getSessionConnectionSource(s) === params.source)
        )
        .map((s) => s.wcTopic as string)

      const disconnectedDapps = await mainCtrl.dapps.disconnectAllDapps(params.source)

      for (const topic of wcTopicsToTerminate) {
        await terminateWcSession(topic)
      }

      // Each disconnect may revoke auto-login policies, which are guarded by a status lock
      // that drops a call while another runs - `revokeAutoLoginPolicies` queues them behind it.
      for (const dapp of disconnectedDapps) {
        const stillConnected = mainCtrl.dapps.hasPermission(dapp.id)
        if (!stillConnected) {
          await revokeAutoLoginPolicies(mainCtrl, dapp.url)
        }
      }

      break
    }

    case 'CHANGE_CURRENT_DAPP_NETWORK': {
      mainCtrl.dapps.updateDapp(params.id, { chainId: params.chainId })
      await mainCtrl.dapps.broadcastDappSessionEvent(
        'chainChanged',
        {
          chain: `0x${params.chainId.toString(16)}`,
          networkVersion: `${params.chainId}`
        },
        params.id
      )
      break
    }

    case 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LEDGER': {
      return await mainCtrl.handleAccountPickerInitLedger(LedgerKeyIterator, params?.requestId)
    }

    case 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR': {
      return await mainCtrl.handleAccountPickerInitTrezor(TrezorKeyIterator, params?.requestId)
    }

    case 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE': {
      return await mainCtrl.handleAccountPickerInitLattice(LatticeKeyIterator, params?.requestId)
    }

    case 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_QR_WALLET': {
      return await mainCtrl.handleAccountPickerInitQr(
        QrKeyIterator,
        params.payload,
        params.requestId
      )
    }

    case 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_NFC_WALLET': {
      return await mainCtrl.handleAccountPickerInitNfc(
        NfcKeyIterator,
        params.payload,
        params.requestId
      )
    }

    case 'WEBVIEW_ORIGIN_CHANGED': {
      try {
        const oldDappId = getDappIdFromUrl(new URL(params.previousOrigin).origin)
        const oldSessionId = getSessionId({ tabId: 1, windowId: undefined, dappId: oldDappId })
        if (mainCtrl.dapps.dappSessions[oldSessionId]) {
          mainCtrl.dapps.deleteDappSession(oldSessionId)
        }
      } catch {
        // Ignore invalid URLs
      }
      break
    }

    /**
     * HANDLE_PROVIDER_REQUEST - Unified handler for both webview and WalletConnect requests
     *
     * This handler processes provider requests (eth_accounts, wallet_getCapabilities, etc.) from
     * both in-app webview dapps and WalletConnect dapps using the SAME communication logic.
     */
    case 'HANDLE_PROVIDER_REQUEST': {
      const autoLockCtrl = eventEmitterRegistry
        .values()
        .find((c: any) => c.name === 'AutoLockController') as any
      const walletStateCtrl = eventEmitterRegistry
        .values()
        .find((c: any) => c.name === 'WalletStateController') as any
      const notificationManager = mainCtrl.ui.notification
      const { tabId, isWalletConnect, isWcAuthenticate, isWcFromInAppBrowser, request, topic } =
        params
      // temp_wc_auth_ is reused for both account-selection (eth_requestAccounts) and
      // the subsequent personal_sign. Only treat it as a temp/handshake session for
      // the account-selection step — personal_sign must go through the signing path.
      const isTempSession =
        topic === `temp_wallet_connect_session_${tabId}` ||
        (topic === `temp_wc_auth_${tabId}` && request.method === 'eth_requestAccounts')

      try {
        const session = await mainCtrl.dapps.getOrCreateDappSession({
          url: request.origin,
          tabId,
          wcTopic: isWalletConnect ? topic : undefined,
          isWcFromInAppBrowser
        })

        if (!isWalletConnect) {
          mainCtrl.dapps.setSessionMessenger(session.sessionId, mobileMessenger, false)
        }

        if (isWalletConnect && params.chainId !== undefined) {
          syncWcDappChainId(mainCtrl, session.id, params.chainId)
        }

        const result = await handleProviderRequests({
          request: { ...params.request, session },
          mainCtrl,
          walletStateCtrl,
          autoLockCtrl,
          requestId: params.requestId,
          providerId: params.providerId,
          notificationManager
        })

        if (isWalletConnect) {
          if (isTempSession) {
            if (!!result) {
              if (isWcAuthenticate) {
                // Account selected — format the SIWE message and dispatch personal_sign
                await prepareWcAuthenticate(params.requestId, result[0], dispatch)
              } else {
                await approveWalletConnectSession(
                  params.requestId,
                  result,
                  dispatch,
                  mainCtrl.networks.networks.map((n) => Number(n.chainId))
                )
              }
            }
          } else if (isWcAuthenticate && request.method === 'personal_sign') {
            // Signing done — approve the authenticate request.
            // authId is embedded in the topic because requestId = authId + 1 to bypass the per-session deduplication guard.
            const authId = parseInt(topic.replace('temp_wc_auth_', ''), 10)
            await approveWcAuthenticate(authId, result, dispatch)
          } else if (isWcAuthenticate) {
            // Other methods in the auth flow (e.g. tabCheckin) only set up metadata —
            // they don't yield a response we forward to WalletKit.
          } else {
            await respondToWalletConnectRequest(params.topic, { result }, params.requestId)
          }
        } else {
          // In-app webview requests - send to the dapp WebView (existing flow)
          emitToDappWebView({
            result,
            error: null,
            requestId: params.requestId,
            providerId: params.providerId,
            topic: params.topic
          })
        }
      } catch (error: any) {
        let errorRes
        try {
          errorRes = error.serialize()
        } catch (e) {
          errorRes = { code: error?.code, message: error?.message ?? String(error) }
        }

        if (isWalletConnect) {
          if (isTempSession) {
            if (isWcAuthenticate) {
              await rejectWcAuthenticate(params.requestId)
            } else {
              await rejectWalletConnectSession(params.requestId)
            }
          } else if (isWcAuthenticate && request.method === 'personal_sign') {
            const authId = parseInt(topic.replace('temp_wc_auth_', ''), 10)
            await rejectWcAuthenticate(authId)
          } else if (isWcAuthenticate) {
            // tabCheckin/etc errors during auth handshake — no auth response to send.
          } else {
            // Raw error - will be formatted into JSON-RPC by walletConnectService
            await respondToWalletConnectRequest(params.topic, { error: errorRes }, params.requestId)
          }
        } else {
          emitToDappWebView({
            result: null,
            error: errorRes,
            requestId: params.requestId,
            providerId: params.providerId,
            topic: params.topic
          })
        }
      }
      break
    }

    case 'SETUP_WC_SESSION_MESSENGER': {
      // Dapps is deferred on mobile, so a pairing can land before it has loaded - and
      // `addDappFromIdentity` below no-ops until it is ready. Idempotent.
      await mainCtrl.dapps.init()
      // Remove temp session if it exists (the one that was created during handshake)
      if (params.tempSessionTopic) {
        mainCtrl.dapps.deleteDappSessionByWcTopic(params.tempSessionTopic)
      }
      // Create actual session
      const session = await mainCtrl.dapps.getOrCreateDappSession({
        url: params.url,
        tabId: params.tabId,
        wcTopic: params.topic,
        isWcFromInAppBrowser: params.isWcFromInAppBrowser
      })
      const resolvedChainId =
        mainCtrl.dapps.pickWalletConnectChainId(params.candidateChainIds) ?? params.chainId
      const messenger = createWcBridgeMessenger(params.topic, resolvedChainId)
      mainCtrl.dapps.setSessionMessenger(session.sessionId, messenger, false)
      mainCtrl.dapps.setSessionProp(session.sessionId, { name: params.name, icon: params.icon })

      const dappId = getDappIdFromUrl(new URL(params.url).origin)
      await mainCtrl.dapps.addDappFromIdentity(
        {
          id: dappId,
          name: params.name ?? getNormalizedHostnameFromUrl(params.url) ?? params.url,
          url: params.url,
          icon: params.icon ?? null,
          chainId: params.chainId,
          candidateChainIds: params.candidateChainIds
        },
        params.isWcFromInAppBrowser ? 'wc-in-app' : 'wc'
      )

      break
    }

    case 'RESTORE_WC_SESSIONS': {
      // Dapps is deferred on mobile and the store reports ready without it, so a WC restore
      // can land first - and `addDappFromIdentity` below no-ops until it is. Idempotent.
      await mainCtrl.dapps.init()
      for (const wcSession of params.sessions) {
        const { topic, name, icon, url, chainId, candidateChainIds, isWcFromInAppBrowser } =
          wcSession
        try {
          const wcTabId = getWcTabIdFromTopic(topic)
          const session = await mainCtrl.dapps.getOrCreateDappSession({
            url,
            tabId: wcTabId,
            wcTopic: topic,
            isWcFromInAppBrowser
          })
          const resolvedChainId =
            mainCtrl.dapps.pickWalletConnectChainId(candidateChainIds) ?? chainId
          const messenger = createWcBridgeMessenger(topic, resolvedChainId)
          mainCtrl.dapps.setSessionMessenger(session.sessionId, messenger, false)
          mainCtrl.dapps.setSessionProp(session.sessionId, { name, icon })

          const dappId = getDappIdFromUrl(new URL(url).origin)
          await mainCtrl.dapps.addDappFromIdentity(
            {
              id: dappId,
              name: name ?? getNormalizedHostnameFromUrl(url) ?? url,
              url,
              icon: icon ?? null,
              chainId,
              candidateChainIds
            },
            isWcFromInAppBrowser ? 'wc-in-app' : 'wc'
          )
        } catch (e) {
          console.error('[Worker] Failed to restore WC session for topic:', topic, e)
        }
      }
      // A session that ended while the app was closed is a disconnect, so revoke the auto-login too
      const disconnectedDapps = await mainCtrl.dapps.dropWcSourcesWithoutSessions()
      for (const dapp of disconnectedDapps) {
        await revokeAutoLoginPolicies(mainCtrl, dapp.url)
      }
      break
    }

    default:
      return console.error(
        `Dispatched ${type} action, but handler in the extension background process not found!`
      )
  }
}
