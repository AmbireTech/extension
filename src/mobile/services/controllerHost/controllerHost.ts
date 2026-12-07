import { EventEmitter as Emitter } from 'events'
import { AppState } from 'react-native'

import { EventEmitterRegistryController } from '@ambire-common/controllers/eventEmitterRegistry/eventEmitterRegistry'
import { MainController } from '@ambire-common/controllers/main/main'
import { ErrorRef } from '@ambire-common/interfaces/eventEmitter'
import { Fetch } from '@ambire-common/interfaces/fetch'
import { UiManager, View } from '@ambire-common/interfaces/ui'
import { getAccountKeysCount } from '@ambire-common/libs/keys/keys'
import { KeystoreSigner } from '@ambire-common/libs/keystoreSigner/keystoreSigner'
import { captureControllerException } from '@common/config/analytics/CrashAnalytics'
import { reportControllerError } from '@common/config/analytics/crashReportHelpers'
import { APP_VERSION, isAndroid, isDev } from '@common/config/env'
import i18n from '@common/config/localization'
import { AutoLockController } from '@common/controllers/auto-lock'
import { WalletStateController } from '@common/controllers/wallet-state'
import LedgerSigner from '@common/modules/hardware-wallet/libs/LedgerSigner'
import TrezorSigner from '@common/modules/hardware-wallet/libs/TrezorSigner'
import QrHardwareController from '@common/modules/hardware-wallets/controllers/QrHardwareController'
import UrQrProtocolAdapter from '@common/modules/hardware-wallets/qr/protocol/UrQrProtocolAdapter'
import NfcHardwareSigner from '@common/modules/hardware-wallets/signers/NfcHardwareSigner'
import QrHardwareSigner from '@common/modules/hardware-wallets/signers/QrHardwareSigner'
import { ROUTES } from '@common/modules/router/constants/common'
import { resolveViewRoute } from '@common/modules/router/helpers'
import { storage } from '@common/services/storage'
import { Action, MethodAction } from '@common/types/actions'
import {
  attachBalanceHint,
  getAppInstanceId,
  isAmbireAnalyticsEnabled,
  isAmbireApiUrl
} from '@common/utils/analytics'
import { fetchWithRelayerCustomHeaders } from '@common/utils/relayerCustomHeaders'
import { MOBILE_VIEW_ID } from '@mobile/constants/ui'
import { handleActions } from '@mobile/handlers/handleActions'
import LedgerController from '@mobile/modules/hardware-wallet/controllers/LedgerController'
import NfcController from '@mobile/modules/hardware-wallet/controllers/NfcController'
import TrezorController from '@mobile/modules/hardware-wallet/controllers/TrezorController'
import NotificationsController from '@mobile/modules/notifications/controllers/NotificationsController'
import {
  ActivityNotification,
  startActivityNotifications
} from '@mobile/modules/notifications/services/activityNotifications'
import { syncBackgroundChecks } from '@mobile/modules/notifications/services/backgroundChecksRegistration'
import {
  isBridgeResultShownByLiveActivity,
  startBridgeLiveActivities,
  startTransactionProgress
} from '@mobile/modules/notifications/services/bridgeLiveActivities'
import {
  getNotificationPermission,
  getPushToken,
  presentLocalNotification,
  getPresentedSafeNotificationIds,
  setUpNotificationPresentation,
  subscribeToPushTokenChanges,
  subscribeToSafeRequestPushes
} from '@mobile/modules/notifications/services/nativeNotifications'
import { createNotificationsRelayer } from '@mobile/modules/notifications/services/notificationsRelayer'
import notificationsStorage from '@mobile/modules/notifications/services/notificationsStorage'
import {
  setHasPendingActivity,
  setHasSafesToCheck
} from '@mobile/modules/notifications/services/pendingActivityFlag'
import {
  getSignableSafes,
  startSafeNotifications
} from '@mobile/modules/notifications/services/safeNotifications'
import { bootProfiler } from '@mobile/services/bootProfiler/bootProfiler'
import { BOOT_MARK } from '@mobile/services/bootProfiler/constants'
import ledgerTransportService from '@mobile/services/ledger/ledgerTransportService'

import { buildStateForFE, queueCtrlStateIfGated, setCriticalControllers } from './bootPhase'
import {
  reportControllerHostError,
  reportFailedAction,
  syncCrashReportContext
} from './crashReporting'
import {
  emitCtrlError,
  emitCtrlUpdate,
  emitNavigate,
  emitOneTimeData,
  emitToast,
  requestWindowAction
} from './uiEvents'

export type ControllerHostConfig = {
  APP_VERSION: string
  RELAYER_URL: string
  COWSWAP_API_KEY: string
  VELCRO_URL: string
  LIFI_EXPLORER_URL: string
  BUNGEE_API_KEY: string
  UNISWAP_API_KEY: string
  criticalControllers: string[]
}

// Sent as the x-app-version header on the requests to Ambire APIs. Same shape as the
// extension's `extension-<version>-<engine>`, so the analytics can tell the apps and
// their platforms apart.
const APP_VERSION_HEADER = `mobile-${APP_VERSION}-${isAndroid ? 'android' : 'ios'}`
// Sent as the x-app-env header. No staging builds on mobile, so the value set is the
// extension's minus 'next'.
const APP_ENV_HEADER = isDev ? 'dev' : 'prod'

// The highest balance seen per account, because a request firing while the portfolio is
// still loading would otherwise under-report it in the balance hint.
const userBalances: Record<string, number> = {}

/**
 * The fetch handed to the controllers. Only the internal Ambire APIs get the analytics
 * headers and params, and only while the user hasn't opted out of Ambire analytics -
 * requests to 3rd parties must never carry anything that identifies the app instance. Resolved per request, because the keystore uid, the invite code and
 * the balance are not available at boot; a request fired before the keystore is
 * constructed goes out with an empty source, same as in the extension.
 */
const fetchWithAnalytics: Fetch = (input, init) => {
  const url = input.toString()
  if (!isAmbireApiUrl(url) || !isAmbireAnalyticsEnabled(mainCtrl?.featureFlags))
    return fetchWithRelayerCustomHeaders(input as any, init as any) as any

  // Optional all the way down, because a request can fire while the controllers are
  // still being constructed
  const currentAccount = mainCtrl?.selectedAccount?.account
  const currentBalance = mainCtrl?.selectedAccount?.portfolio?.totalBalance || 0
  if (currentAccount && (userBalances[currentAccount.addr] || 0) < currentBalance)
    userBalances[currentAccount.addr] = currentBalance

  // The balance hint is worth attaching only if the user has keys for the account
  const hasCurrentAccountKeys =
    !!mainCtrl &&
    !!currentAccount &&
    !!getAccountKeysCount({
      accountAddr: currentAccount.addr,
      keys: mainCtrl.keystore.keys,
      accounts: mainCtrl.accounts.accounts
    })

  const urlWithHint =
    currentAccount && hasCurrentAccountKeys
      ? attachBalanceHint(url, currentAccount.addr, userBalances[currentAccount.addr] || 0)
      : url

  return fetchWithRelayerCustomHeaders(urlWithHint, {
    ...(init as any),
    // Applied last, so that the caller can never overwrite the analytics data
    headers: {
      ...(init?.headers as Record<string, string>),
      'x-app-source': getAppInstanceId(
        mainCtrl?.keystore?.keyStoreUid || null,
        mainCtrl?.invite?.verifiedCode || ''
      ),
      'x-app-version': APP_VERSION_HEADER,
      'x-app-env': APP_ENV_HEADER
    }
  }) as any
}

const ctrlOnUpdateIsDirtyFlags: Record<string, boolean> = {}

function debounceFrontEndEventUpdatesOnSameTick(
  ctrlName: string,
  ctrl: any,
  forceEmit?: boolean
): 'DEBOUNCED' | 'EMITTED' {
  const sendUpdate = () => {
    // Paused dynamic controllers may finish async work after being replaced.
    // Re-resolve the live controller from the registry instead of using the
    // captured `ctrl` so a stale/removed instance never streams to the UI.
    const registeredCtrl = eventEmitterRegistry.values().find((c) => c.name === ctrlName)
    if (!registeredCtrl) return

    emitCtrlUpdate(ctrlName, buildStateForFE(ctrlName, registeredCtrl), forceEmit)
  }

  /**
   * Bypasses both host and React batching, ensuring that the state update is
   * immediately applied at the application level.
   * forceEmit also bypasses the boot-phase deferral — it is reserved for cases where
   * the UI is actively waiting on the update (status flags driven by user actions).
   */
  if (forceEmit) {
    sendUpdate()
    return 'EMITTED'
  }

  if (queueCtrlStateIfGated(ctrlName, ctrl, forceEmit)) return 'DEBOUNCED'

  if (ctrlOnUpdateIsDirtyFlags[ctrlName]) return 'DEBOUNCED'
  ctrlOnUpdateIsDirtyFlags[ctrlName] = true

  // Debounce multiple emits in the same tick and only execute one of them
  setTimeout(() => {
    if (ctrlOnUpdateIsDirtyFlags[ctrlName]) {
      // If the toJSON method of a controller ever throws, we want to catch it here
      // otherwise the ctrlOnUpdateIsDirtyFlags flag will remain true forever and no further updates
      // will be sent to the UI for that controller
      try {
        sendUpdate()
      } catch (err) {
        ;(err as any).controllerName = ctrlName
        console.error('Debug: Failed to send update to UI for ctrl', ctrlName, err)
        emitCtrlError(ctrlName, [{ message: (err as any).message, stack: (err as any).stack }])
        reportControllerHostError(err, ctrlName)
      }
    }
    ctrlOnUpdateIsDirtyFlags[ctrlName] = false
  }, 0)

  return 'EMITTED'
}

/** The names of the registered controllers, as of the last registry change. */
let registeredCtrlNames = new Set<string>()

/**
 * Tells the UI that the controllers removed from the registry are gone, so it doesn't keep
 * their last state: a removed controller's pending update is dropped (see `sendUpdate`), and
 * a new one with the same name would show it until it streams its own, e.g. the previous
 * transaction's signing state on the next sign screen. Checked on the next tick, as a
 * controller replaced by a new one is removed before the new one is added.
 */
const clearRemovedCtrlStatesOnNextTick = () => {
  setTimeout(() => {
    const currentNames = new Set(eventEmitterRegistry.values().map((ctrl) => ctrl.name))
    registeredCtrlNames.forEach((ctrlName) => {
      if (!currentNames.has(ctrlName)) emitCtrlUpdate(ctrlName, null)
    })
    registeredCtrlNames = currentNames
  }, 0)
}

const eventEmitterRegistry = new EventEmitterRegistryController(() => {
  clearRemovedCtrlStatesOnNextTick()

  eventEmitterRegistry.values().forEach((ctrl: any) => {
    const hasOnUpdateInitialized = ctrl.onUpdateIds.includes('mobile')
    if (!hasOnUpdateInitialized) {
      ctrl.onUpdate((forceEmit: boolean) => {
        debounceFrontEndEventUpdatesOnSameTick(ctrl.name, ctrl, forceEmit)
        if (mainCtrl) syncCrashReportContext(ctrl, mainCtrl)
      }, 'mobile')
    }

    const hasOnErrorInitialized = ctrl.onErrorIds.includes('mobile')
    if (!hasOnErrorInitialized) {
      ctrl.onError((error: ErrorRef) => {
        if (!ctrl.isInRegistry()) return

        emitCtrlError(ctrl.name, ctrl.emittedErrors)
        reportControllerError(error, ctrl.name, captureControllerException)
      }, 'mobile')
    }
  })
})

let mainCtrl: MainController | null = null
let notificationsCtrl: NotificationsController | null = null
let nextWindowId = 1
let currentWindowId = 1

const buildUiManager = (): UiManager => ({
  window: {
    open: async () => {
      currentWindowId = nextWindowId++
      // Await animation completion before resolving (mirrors chrome.windows.create).
      await requestWindowAction({ type: 'open', winId: currentWindowId })
      return {
        id: currentWindowId,
        width: 0,
        height: 0,
        left: 0,
        top: 0,
        focused: true,
        createdFromWindowId: 0
      }
    },
    focus: async () => {
      // Await confirmation before resolving (mirrors chrome.windows.update).
      await requestWindowAction({ type: 'focus', winId: currentWindowId })
      return {
        id: currentWindowId,
        width: 0,
        height: 0,
        left: 0,
        top: 0,
        focused: true,
        createdFromWindowId: 0
      }
    },
    closePopupWithUrl: async () => {},
    remove: async (winId: any) => {
      if (winId === 'popup') {
        return
      }
      const targetWinId = typeof winId === 'number' ? winId : currentWindowId
      // Await close animation completion before resolving (mirrors chrome.windows.remove).
      await requestWindowAction({ type: 'remove', winId: targetWinId })
    },
    event: new Emitter()
  },
  // The controllers' notifications are posted only when the app is in the background,
  // because while it is open the screen already shows the same thing
  notification: {
    create: async ({ title, message }) => {
      if (AppState.currentState === 'active') return
      if (!notificationsCtrl?.canPost('transactions')) return

      // Caught here, as the controllers await it right after broadcasting or signing, and a
      // notification that fails to show must not fail them
      await presentLocalNotification({
        title,
        body: message,
        data: { category: 'transactions' }
      }).catch((error) => {
        console.error('Notifications: posting failed', error)
        reportControllerHostError(error, 'NotificationsController')
      })
    }
  },
  message: {
    sendToastMessage: (text: string, options: any) => emitToast(text, options),
    sendUiMessage: (params: any) => emitOneTimeData(params),
    sendNavigateMessage: (_viewId: string, route: string, params: any) =>
      emitNavigate(route, params)
  },
  // Reads `mainCtrl` when called rather than when built, because the ui manager is
  // constructed as an argument to the MainController that assigns it.
  resolveViewRoute: (view: View) => resolveViewRoute(mainCtrl!, view)
})

/**
 * Builds every controller and returns their names, which is what the UI's
 * controllerStore needs to know what to wait for. Idempotent: calling it again
 * returns the same names without rebuilding anything, so a Fast Refresh or a
 * provider remount can never produce a second MainController.
 *
 * Throws nothing — a failure during construction is reported to the UI as an
 * `Init` controller error.
 */
export const initControllerHost = (config: ControllerHostConfig): string[] => {
  if (mainCtrl) return eventEmitterRegistry.values().map((c) => c.name)

  try {
    setCriticalControllers(config.criticalControllers)

    const ledgerCtrl = new LedgerController({
      // Ledger keys imported on mobile before the model was stored have it as 'unknown'
      onKeyConfirmed: (addr, deviceModel) => {
        void mainCtrl?.keystore.updateUnknownKeyDeviceModel({ addr, type: 'ledger', deviceModel })
      }
    })
    ledgerTransportService.setIsSigningReportAllowed(
      () => !!mainCtrl?.featureFlags.isFeatureEnabled('ledgerSigningReports')
    )
    const trezorCtrl = new TrezorController()
    const qrCtrl = new QrHardwareController(new UrQrProtocolAdapter(), eventEmitterRegistry)
    // NFC cards (Keycard, ...) tap-to-sign: the controller only forwards signing to
    // the tapped card's native service, which owns the NFC radio and the credentials.
    const nfcCtrl = new NfcController()

    bootProfiler.startSpan(BOOT_MARK.rnMainCtrlConstructed)
    mainCtrl = new MainController({
      eventEmitterRegistry,
      storageAPI: storage,
      appVersion: config.APP_VERSION,
      platform: isAndroid ? 'mobile-android' : 'mobile-ios',
      fetch: fetchWithAnalytics as any,
      // Not bundled on mobile (~23 MB). Empty, so the prover refuses to start instead of failing
      // later with an unclear fetch error.
      privacyPoolsCircuitsBaseUrl: '',
      relayerUrl: config.RELAYER_URL,
      velcroUrl: config.VELCRO_URL,
      liFiApiKey: config.LIFI_EXPLORER_URL,
      bungeeApiKey: config.BUNGEE_API_KEY,
      uniswapApiKey: config.UNISWAP_API_KEY,
      cowSwapApiKey: config.COWSWAP_API_KEY,
      keystoreSigners: {
        internal: KeystoreSigner,
        // TODO: there is a mismatch in hw signer types, it's not a big deal
        ledger: LedgerSigner,
        trezor: TrezorSigner,
        qr: QrHardwareSigner,
        nfc: NfcHardwareSigner
      } as any,
      externalSignerControllers: {
        ledger: ledgerCtrl,
        trezor: trezorCtrl,
        qr: qrCtrl,
        nfc: nfcCtrl
      } as any,
      uiManager: buildUiManager()
    })
    bootProfiler.endSpan(BOOT_MARK.rnMainCtrlConstructed)

    bootProfiler.startSpan(BOOT_MARK.rnWalletStateCtrlConstructed)

    new WalletStateController({
      eventEmitterRegistry,
      onLogLevelUpdateCallback: () => Promise.resolve(),
      storage
    })
    bootProfiler.endSpan(BOOT_MARK.rnWalletStateCtrlConstructed)

    bootProfiler.startSpan(BOOT_MARK.rnAutoLockCtrlConstructed)

    new AutoLockController(eventEmitterRegistry, () => mainCtrl!.lock(), storage)
    bootProfiler.endSpan(BOOT_MARK.rnAutoLockCtrlConstructed)

    const notificationsRelayer = createNotificationsRelayer(config.RELAYER_URL)
    const notifications = new NotificationsController({
      eventEmitterRegistry,
      store: notificationsStorage,
      relayer: notificationsRelayer,
      getPushToken,
      getPermission: getNotificationPermission,
      getLanguage: () => i18n.language,
      platform: isAndroid ? 'android' : 'ios',
      appVersion: config.APP_VERSION
    })
    notificationsCtrl = notifications
    // Lives as long as the app, like the controllers
    subscribeToPushTokenChanges((token) => notifications.onPushTokenChanged(token))
    // The user may have allowed or blocked notifications in the phone's settings meanwhile
    AppState.addEventListener('change', (appState) => {
      // Never rejects, as it reports its own errors
      if (appState === 'active') void notifications.refreshPermission()
    })
    setUpNotificationPresentation().catch((error) => {
      console.error('Notifications: setting up how they are shown failed', error)
      reportControllerHostError(error, 'NotificationsController')
    })
    const postNotification = ({ category, title, body }: ActivityNotification) => {
      if (!notifications.canPost(category)) return

      presentLocalNotification({
        title,
        body,
        data: { category, route: ROUTES.dashboard }
      }).catch((error) => {
        console.error('Notifications: posting failed', error)
        reportControllerHostError(error, 'NotificationsController')
      })
    }
    startActivityNotifications({
      mainCtrl,
      notify: postNotification,
      isRouteNotifiedElsewhere: isBridgeResultShownByLiveActivity,
      onHasPendingChange: setHasPendingActivity,
      onError: (error) => {
        console.error('Notifications: checking for finished transactions failed', error)
        reportControllerHostError(error, 'NotificationsController')
      }
    })
    // The relayer watches these Safes while Use Ambire servers is on, to notify right away
    const controllers = mainCtrl
    const sendSignableSafes = () => {
      const signableSafes = getSignableSafes(controllers)
      if (!signableSafes) return

      notifications.setSafes({
        safes: signableSafes,
        texts: {
          title: i18n.t('Your Safe needs your signature'),
          body: i18n.t('A Safe you sign for has a new request to sign.')
        }
      })
    }
    // Their last update may come before they finish loading, so this sends the first list.
    // Settled, as a failed load clears its promise too, so this never rejects
    void Promise.allSettled([
      mainCtrl.featureFlags.initialLoadPromise,
      mainCtrl.accounts.initialLoadPromise,
      mainCtrl.keystore.initialLoadPromise
    ]).then(sendSignableSafes)
    mainCtrl.accounts.onUpdate(sendSignableSafes)
    mainCtrl.keystore.onUpdate(sendSignableSafes)
    mainCtrl.featureFlags.onUpdate(sendSignableSafes)
    // The Safe's requests are fetched again only after a few minutes, so the screen would keep
    // showing the old ones. The fetch also lets startSafeNotifications post what this device
    // has to sign, as the push itself is hidden. Fetches only when the selected account is a Safe
    let isRefreshingAfterSafePush = false
    subscribeToSafeRequestPushes(() => {
      isRefreshingAfterSafePush = true
      controllers
        .refreshSafeTxns()
        .catch((error) => {
          console.error('Notifications: refreshing the Safe requests after a push failed', error)
          reportControllerHostError(error, 'MainController')
        })
        .finally(() => {
          isRefreshingAfterSafePush = false
        })
    })
    // A push that arrives while the app is in the background or closed doesn't reach the app,
    // and the fetch on returning to it is skipped when the last one was recent. So the Safe
    // notifications in the system's list are checked instead, once the wallet is unlocked
    const handledSafeNotificationIds = new Set<string>()
    const refreshForSafeNotificationsWhileAway = async () => {
      if (!controllers.keystore.isUnlocked) return

      const presentedIds = await getPresentedSafeNotificationIds()
      handledSafeNotificationIds.forEach((id) => {
        if (!presentedIds.includes(id)) handledSafeNotificationIds.delete(id)
      })
      const newIds = presentedIds.filter((id) => !handledSafeNotificationIds.has(id))
      if (!newIds.length) return

      newIds.forEach((id) => handledSafeNotificationIds.add(id))
      await controllers.refreshSafeTxns()
    }
    const checkSafeNotificationsWhileAway = () => {
      refreshForSafeNotificationsWhileAway().catch((error) => {
        console.error('Notifications: refreshing the Safe requests on return failed', error)
        reportControllerHostError(error, 'MainController')
      })
    }
    let wasUnlocked = controllers.keystore.isUnlocked
    controllers.keystore.onUpdate(() => {
      const { isUnlocked } = controllers.keystore
      if (isUnlocked && !wasUnlocked) checkSafeNotificationsWhileAway()
      wasUnlocked = isUnlocked
    })
    // Lives as long as the app, like the controllers
    AppState.addEventListener('change', (appState) => {
      if (appState === 'active') checkSafeNotificationsWhileAway()
    })
    checkSafeNotificationsWhileAway()
    startSafeNotifications({
      mainCtrl,
      store: notificationsStorage,
      // Posted by the phone only when the relayer doesn't already notify about them
      isAllowed: () =>
        notifications.canPost('safe') && !notifications.areSafeRequestsNotifiedByRelayer,
      // While the app is open, the relayer's pushes are hidden, as they can't tell the device
      // that proposed a txn from the others, so the phone posts them itself. Only for the fetch
      // a push started, as a later fetch may find what the relayer pushed while the app was closed
      isAllowedWhileOpen: () =>
        notifications.canPost('safe') &&
        (isRefreshingAfterSafePush || !notifications.areSafeRequestsNotifiedByRelayer),
      subscribeToSettings: (onChange) => notifications.onUpdate(onChange),
      notify: postNotification,
      onHasSafesToCheckChange: setHasSafesToCheck,
      onError: (error) => {
        console.error('Notifications: checking for new Safe requests failed', error)
        reportControllerHostError(error, 'NotificationsController')
      }
    })
    startBridgeLiveActivities({
      mainCtrl,
      isAllowed: () => notifications.canPost('bridges'),
      canUseAmbireServers: () => notifications.settings.useAmbireServers,
      relayer: notificationsRelayer,
      notify: postNotification,
      onError: (error) => {
        console.error('Notifications: updating the bridge on the Lock Screen failed', error)
        reportControllerHostError(error, 'NotificationsController')
      }
    })
    startTransactionProgress({
      mainCtrl,
      isAllowed: () => notifications.canPost('transactions'),
      onError: (error) => {
        console.error('Notifications: showing the transaction progress failed', error)
        reportControllerHostError(error, 'NotificationsController')
      }
    })
    const syncBackgroundChecksWithSettings = () => {
      // Unknown until read, and removing the checks only to add them back would reset them
      if (notifications.permission === null) return

      syncBackgroundChecks(notifications.isOn, notifications.settings).catch((error) => {
        console.error('Notifications: scheduling the background checks failed', error)
        reportControllerHostError(error, 'NotificationsController')
      })
    }
    syncBackgroundChecksWithSettings()
    notifications.onUpdate(syncBackgroundChecksWithSettings)

    const allControllerNames = eventEmitterRegistry.values().map((c) => c.name)
    bootProfiler.mark(BOOT_MARK.rnControllersReady, { count: allControllerNames.length })

    return allControllerNames
  } catch (e: any) {
    emitCtrlError('Init', [{ message: e.message, stack: e.stack }])
    reportControllerHostError(e, 'Init')
    return []
  }
}

/**
 * Tells the controllers the app's screen is open, so they refresh as for an open wallet (e.g.
 * the portfolio). Called by the UI only, as a background wake-up builds the controllers too.
 * A no-op until initControllerHost has built them, and once the view is added.
 */
export const addAppView = () => {
  mainCtrl?.ui.addView({ id: MOBILE_VIEW_ID, type: 'mobile' })
}

/**
 * Asks the controllers, for a background wake-up, for the latest status of the pending
 * transactions, swaps and bridges, and for the Safes' pending counts. The notification
 * watchers post what changed. A no-op until initControllerHost has built them.
 */
export const refreshInBackground = async ({
  shouldCheckActivity,
  shouldCheckSafes
}: {
  shouldCheckActivity: boolean
  shouldCheckSafes: boolean
}) => {
  const ctrl = mainCtrl
  if (!ctrl) return

  const checkActivity = async () => {
    await ctrl.updateAccountsOpsStatuses()
    // Not checkForActiveRoutesStatusUpdate, which drops the statuses of the routes that no
    // continuous update has started for, as with the routes restored on a cold start
    await ctrl.swapAndBridge.continuouslyUpdateActiveRoutes()
  }

  await Promise.all([
    shouldCheckActivity && checkActivity(),
    // The app starts locked when woken, so the Safes are checked as a background check
    shouldCheckSafes &&
      ctrl.safe.updateOtherSafesPendingCounts(undefined, { isBackgroundCheck: true })
  ])
}

/**
 * Runs one action against the controllers. A no-op until initControllerHost has
 * built them, which matches the worker's behaviour of dropping actions dispatched
 * before it finished booting.
 */
export const dispatchToControllers = (action: MethodAction | Action) => {
  if (!mainCtrl) return

  handleActions(action, {
    eventEmitterRegistry,
    mainCtrl,
    dispatch: dispatchToControllers
  }).catch((error: unknown) => reportFailedAction(action, error))
}
