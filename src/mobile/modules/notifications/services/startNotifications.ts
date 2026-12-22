import { AppState } from 'react-native'

import { isAndroid } from '@common/config/env'
import i18n from '@common/config/localization'
import { ROUTES } from '@common/modules/router/constants/common'
import NotificationsController from '@mobile/modules/notifications/controllers/NotificationsController'
import { reportControllerHostError } from '@mobile/services/controllerHost/crashReporting'

import { ActivityNotification, startActivityNotifications } from './activityNotifications'
import { syncBackgroundChecks } from './backgroundChecksRegistration'
import {
  isBridgeResultShownByLiveActivity,
  startBridgeLiveActivities,
  startTransactionProgress
} from './bridgeLiveActivities'
import { stopAmbireServersOnMaxPrivacy } from './maxPrivacyNotifications'
import {
  getNotificationPermission,
  getPresentedSafeNotificationIds,
  getPushToken,
  presentLocalNotification,
  setUpNotificationPresentation,
  subscribeToPushTokenChanges,
  subscribeToSafeRequestPushes
} from './nativeNotifications'
import { createNotificationsRelayer } from './notificationsRelayer'
import notificationsStorage from './notificationsStorage'
import { setHasPendingActivity, setHasSafesToCheck } from './pendingActivityFlag'
import { getSignableSafes, startSafeNotifications } from './safeNotifications'
import { getSafeAddressByTag, tagSafes } from './safeTags'

import type { EventEmitterRegistryController } from '@ambire-common/controllers/eventEmitterRegistry/eventEmitterRegistry'
import type { MainController } from '@ambire-common/controllers/main/main'

/** Logs and reports a failure of the notifications, named by what was being done */
const reportFailure =
  (action: string, controllerName = 'NotificationsController') =>
  (error: unknown) => {
    console.error(`Notifications: ${action} failed`, error)
    reportControllerHostError(error, controllerName)
  }

/**
 * Builds the NotificationsController and starts everything that posts or schedules
 * notifications: the finished transactions, swaps and bridges, the Safe requests, the bridge
 * Live Activities, the progress of the Android transactions and the background checks. They
 * live as long as the app, like the controllers. Returns the controller.
 */
export const startNotifications = ({
  mainCtrl,
  eventEmitterRegistry,
  relayerUrl,
  appVersion
}: {
  mainCtrl: MainController
  eventEmitterRegistry: EventEmitterRegistryController
  relayerUrl: string
  appVersion: string
}) => {
  const notificationsRelayer = createNotificationsRelayer(relayerUrl)
  const notifications = new NotificationsController({
    eventEmitterRegistry,
    store: notificationsStorage,
    relayer: notificationsRelayer,
    getPushToken,
    getPermission: getNotificationPermission,
    getLanguage: () => i18n.language,
    platform: isAndroid ? 'android' : 'ios',
    appVersion
  })
  // Lives as long as the app, like the controllers
  subscribeToPushTokenChanges((token) => notifications.onPushTokenChanged(token))
  stopAmbireServersOnMaxPrivacy({ featureFlags: mainCtrl.featureFlags, notifications })
  // The user may have allowed or blocked notifications in the phone's settings meanwhile
  AppState.addEventListener('change', (appState) => {
    // Never rejects, as it reports its own errors
    if (appState === 'active') void notifications.refreshPermission()
  })
  setUpNotificationPresentation().catch(reportFailure('setting up how they are shown'))
  const postNotification = ({ category, title, body, accountAddr }: ActivityNotification) => {
    if (!notifications.canPost(category)) return

    presentLocalNotification({
      title,
      body,
      data: { category, route: ROUTES.dashboard, accountAddr }
    }).catch(reportFailure('posting'))
  }
  startActivityNotifications({
    mainCtrl,
    notify: postNotification,
    isRouteNotifiedElsewhere: isBridgeResultShownByLiveActivity,
    onHasPendingChange: setHasPendingActivity,
    onError: reportFailure('checking for finished transactions')
  })
  // The relayer watches these Safes while Use Ambire servers is on, to notify right away
  const sendSignableSafes = () => {
    const signableSafes = getSignableSafes(mainCtrl)
    if (!signableSafes) return

    notifications.setSafes({
      safes: tagSafes(signableSafes),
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
  // has to sign, as the push itself is hidden. That fetch covers only the selected Safe while
  // the wallet is unlocked, so for another Safe, or while locked, the pushed Safe's counts are
  // refreshed too. Counted, as another push may come while one is being handled
  let safePushRefreshesRunning = 0
  subscribeToSafeRequestPushes((safeTag) => {
    const pushedSafeAddr = safeTag ? getSafeAddressByTag(safeTag) : null
    const isFetchedAsSelected =
      mainCtrl.keystore.isUnlocked && mainCtrl.selectedAccount.account?.addr === pushedSafeAddr
    safePushRefreshesRunning++
    // Never rejects, as each refresh reports its own errors
    void Promise.all([
      mainCtrl
        .refreshSafeTxns()
        .catch(reportFailure('refreshing the Safe requests after a push', 'MainController')),
      !!pushedSafeAddr &&
        !isFetchedAsSelected &&
        mainCtrl.safe
          .refreshSafePendingCounts(pushedSafeAddr)
          .catch(reportFailure('refreshing the pushed Safe after a push', 'SafeController'))
    ]).finally(() => {
      safePushRefreshesRunning--
    })
  })
  // A push that arrives while the app is in the background or closed doesn't reach the app,
  // and the fetch on returning to it is skipped when the last one was recent. So the Safe
  // notifications in the system's list are checked instead, once the wallet is unlocked
  const handledSafeNotificationIds = new Set<string>()
  const refreshForSafeNotificationsWhileAway = async () => {
    if (!mainCtrl.keystore.isUnlocked) return

    const presentedIds = await getPresentedSafeNotificationIds()
    handledSafeNotificationIds.forEach((id) => {
      if (!presentedIds.includes(id)) handledSafeNotificationIds.delete(id)
    })
    const newIds = presentedIds.filter((id) => !handledSafeNotificationIds.has(id))
    if (!newIds.length) return

    newIds.forEach((id) => handledSafeNotificationIds.add(id))
    await mainCtrl.refreshSafeTxns()
  }
  const checkSafeNotificationsWhileAway = () => {
    refreshForSafeNotificationsWhileAway().catch(
      reportFailure('refreshing the Safe requests on return', 'MainController')
    )
  }
  let wasUnlocked = mainCtrl.keystore.isUnlocked
  mainCtrl.keystore.onUpdate(() => {
    const { isUnlocked } = mainCtrl.keystore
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
      (safePushRefreshesRunning > 0 || !notifications.areSafeRequestsNotifiedByRelayer),
    subscribeToSettings: (onChange) => notifications.onUpdate(onChange),
    notify: postNotification,
    onHasSafesToCheckChange: setHasSafesToCheck,
    onError: reportFailure('checking for new Safe requests')
  })
  startBridgeLiveActivities({
    mainCtrl,
    isAllowed: () => notifications.canPost('bridges'),
    canUseAmbireServers: () => notifications.settings.useAmbireServers,
    relayer: notificationsRelayer,
    notify: postNotification,
    onError: reportFailure('updating the bridge on the Lock Screen')
  })
  startTransactionProgress({
    mainCtrl,
    isAllowed: () => notifications.canPost('transactions'),
    onError: reportFailure('showing the transaction progress')
  })
  const syncBackgroundChecksWithSettings = () => {
    // Unknown until read, and removing the checks only to add them back would reset them
    if (notifications.permission === null) return

    syncBackgroundChecks(notifications.isOn, notifications.settings).catch(
      reportFailure('scheduling the background checks')
    )
  }
  syncBackgroundChecksWithSettings()
  notifications.onUpdate(syncBackgroundChecksWithSettings)

  return notifications
}
