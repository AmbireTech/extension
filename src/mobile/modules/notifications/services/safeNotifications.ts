import { AppState } from 'react-native'

import { isSafeWithImportedOwner } from '@ambire-common/libs/safe/safe'
import i18n from '@common/config/localization'

import { ActivityNotification, createNetworkNameGetter } from './activityNotifications'

import type { MainController } from '@ambire-common/controllers/main/main'

/** How many txns and messages wait for a signature from this device, per Safe and chain id */
export type SafePendingCounts = Record<string, Record<string, number>>

export interface NewSafeRequests {
  safeAddr: string
  chainId: string
  count: number
}

/** The subset of MMKV the watcher uses, so tests can pass an in-memory one */
interface SafeCountsStore {
  getString: (key: string) => string | undefined
  set: (key: string, value: string) => void
}

/** The counts the user was last told about or saw, so a new app start doesn't repeat them */
const KNOWN_SAFE_COUNTS_KEY = 'knownSafeUnsignedCounts'

/**
 * What is pending now that was not before. A Safe and chain seen for the first time counts as
 * known, because nothing tells whether its pending items are new.
 */
export const getNewSafeRequests = (
  known: SafePendingCounts,
  current: SafePendingCounts
): NewSafeRequests[] =>
  Object.entries(current).flatMap(([safeAddr, countByChainId]) =>
    Object.entries(countByChainId).flatMap(([chainId, count]) => {
      const knownCount = known[safeAddr]?.[chainId]
      if (knownCount === undefined || count <= knownCount) return []

      return [{ safeAddr, chainId, count: count - knownCount }]
    })
  )

/**
 * The known counts updated with the current ones. A Safe missing from the current counts
 * keeps its known ones, because after a new app start only the fetched Safes have counts.
 */
export const mergeSafeCounts = (
  known: SafePendingCounts,
  current: SafePendingCounts
): SafePendingCounts => {
  const merged = { ...known }
  Object.entries(current).forEach(([safeAddr, countByChainId]) => {
    merged[safeAddr] = { ...known[safeAddr], ...countByChainId }
  })
  return merged
}

export const getSafeNotification = (
  { count, safeAddr }: NewSafeRequests,
  safeName: string,
  networkName: string
): ActivityNotification => ({
  category: 'safe',
  accountAddr: safeAddr,
  title: i18n.t('Your Safe needs your signature'),
  body:
    count === 1
      ? i18n.t('{{safe}} has a new request to sign on {{network}}.', {
          safe: safeName,
          network: networkName
        })
      : i18n.t('{{safe}} has {{count}} new requests to sign on {{network}}.', {
          safe: safeName,
          count,
          network: networkName
        })
})

/**
 * The Safes the user can sign for, meaning those with an owner key on this phone, on each
 * network they are deployed on. None while the user opted out of the Safe API, as the relayer
 * would ask it about them. Null while the list may be incomplete, so the relayer doesn't drop
 * the Safes it watches: before the controllers load, while account states load (one network
 * at a time), or before a Safe's networks are known, as only the selected account's state is
 * loaded at start and the others come with the Safe controller's refresh
 */
export const getSignableSafes = (mainCtrl: MainController) => {
  const { featureFlags, accounts, keystore } = mainCtrl
  const isLoading =
    !!featureFlags.initialLoadPromise ||
    !!accounts.initialLoadPromise ||
    !!keystore.initialLoadPromise ||
    accounts.areAccountStatesLoading
  if (isLoading) return null
  if (!featureFlags.isFeatureEnabled('safeApi')) return []

  const signableSafes = accounts.accounts.filter((account) =>
    isSafeWithImportedOwner(account, keystore, accounts.accountStates[account.addr])
  )
  if (signableSafes.some((account) => !accounts.accountStates[account.addr])) return null

  return signableSafes.flatMap((account) =>
    Object.entries(accounts.accountStates[account.addr] ?? {})
      .filter(([, accountState]) => accountState.isDeployed)
      .map(([chainId]) => ({ chainId: Number(chainId), address: account.addr }))
  )
}

/**
 * Whether the signing screen of a request of this Safe on this chain is open, as then this is
 * the device signing it, and the new request is likely the one being signed
 */
const isBeingSignedOnThisDevice = (
  mainCtrl: MainController,
  { safeAddr, chainId }: NewSafeRequests
) => {
  const { requestWindow, currentUserRequest } = mainCtrl.requests
  if (!requestWindow.windowProps || !currentUserRequest) return false

  const { accountAddr, chainId: requestChainId } = currentUserRequest.meta
  return (
    accountAddr === safeAddr &&
    (requestChainId === undefined || requestChainId.toString() === chainId)
  )
}

const readKnownCounts = (store: SafeCountsStore): SafePendingCounts => {
  const serialized = store.getString(KNOWN_SAFE_COUNTS_KEY)
  if (!serialized) return {}

  try {
    return JSON.parse(serialized) as SafePendingCounts
  } catch (error) {
    console.error('Notifications: unreadable known Safe counts, starting over', error)
    return {}
  }
}

/**
 * Posts a notification when a Safe gets new txns or messages to sign, also while the app is
 * open, as the user may be on a screen without the Safe banners. Only what an owner key on this
 * device can still sign counts, so the device that proposed a txn with its only owner key is not
 * told about it, and nothing is posted about a Safe while its signing screen is open, as that
 * device is the one signing. The counts
 * come from the Safe controller, which a background check refreshes even while the wallet is
 * locked.
 *
 * Also reports whether the user has a Safe to check, so a background wake-up starts the
 * controllers for it. Returns the function that stops it.
 */
export const startSafeNotifications = ({
  mainCtrl,
  store,
  isAllowed,
  isAllowedWhileOpen,
  subscribeToSettings,
  notify,
  onHasSafesToCheckChange,
  onError
}: {
  mainCtrl: MainController
  store: SafeCountsStore
  isAllowed: () => boolean
  /** Replaces `isAllowed` for posting while the app is open */
  isAllowedWhileOpen: () => boolean
  /** Called back when the notification settings change, as they decide `isAllowed` */
  subscribeToSettings: (onChange: () => void) => () => void
  notify: (notification: ActivityNotification) => void
  onHasSafesToCheckChange: (hasSafesToCheck: boolean) => void
  onError: (error: unknown) => void
}) => {
  const getNetworkName = createNetworkNameGetter(mainCtrl)
  let knownCounts = readKnownCounts(store)
  let hasSafesToCheck: boolean | null = null

  const getSafeName = (safeAddr: string) =>
    mainCtrl.accounts.accounts.find(({ addr }) => addr === safeAddr)?.preferences.label ||
    i18n.t('Your Safe') ||
    ''

  const notifyNewRequests = () => {
    const currentCounts = mainCtrl.safe.unsignedCountBySafe
    const canPost = AppState.currentState === 'active' ? isAllowedWhileOpen() : isAllowed()
    if (canPost) {
      getNewSafeRequests(knownCounts, currentCounts)
        .filter((newRequests) => !isBeingSignedOnThisDevice(mainCtrl, newRequests))
        .forEach((newRequests) =>
          notify(
            getSafeNotification(
              newRequests,
              getSafeName(newRequests.safeAddr),
              getNetworkName(BigInt(newRequests.chainId))
            )
          )
        )
    }

    const mergedCounts = mergeSafeCounts(knownCounts, currentCounts)
    if (JSON.stringify(mergedCounts) === JSON.stringify(knownCounts)) return

    knownCounts = mergedCounts
    store.set(KNOWN_SAFE_COUNTS_KEY, JSON.stringify(mergedCounts))
  }

  // Only the Safes with an imported owner, as the user can't sign for the others
  const reportHasSafesToCheck = () => {
    const nextHasSafesToCheck =
      isAllowed() &&
      mainCtrl.accounts.accounts.some((account) =>
        isSafeWithImportedOwner(
          account,
          mainCtrl.keystore,
          mainCtrl.accounts.accountStates[account.addr]
        )
      )
    if (nextHasSafesToCheck === hasSafesToCheck) return

    hasSafesToCheck = nextHasSafesToCheck
    onHasSafesToCheckChange(nextHasSafesToCheck)
  }

  const withErrorReporting = (run: () => void) => () => {
    try {
      run()
    } catch (error) {
      onError(error)
    }
  }

  const onSafeUpdate = withErrorReporting(notifyNewRequests)
  const onAccountsUpdate = withErrorReporting(reportHasSafesToCheck)
  onSafeUpdate()
  onAccountsUpdate()
  const unsubscribeFromSafe = mainCtrl.safe.onUpdate(onSafeUpdate)
  const unsubscribeFromAccounts = mainCtrl.accounts.onUpdate(onAccountsUpdate)
  // Importing or removing an owner key updates only the keystore
  const unsubscribeFromKeystore = mainCtrl.keystore.onUpdate(onAccountsUpdate)
  const unsubscribeFromSettings = subscribeToSettings(onAccountsUpdate)

  return () => {
    unsubscribeFromSafe()
    unsubscribeFromAccounts()
    unsubscribeFromKeystore()
    unsubscribeFromSettings()
  }
}
