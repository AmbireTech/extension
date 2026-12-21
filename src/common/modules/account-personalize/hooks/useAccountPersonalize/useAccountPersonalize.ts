import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'

import { Account } from '@ambire-common/interfaces/account'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { ReplyTimeoutError } from '@common/hooks/useController/waitForReply'
import { ADD_ACCOUNTS_TIMEOUT_MS } from '@common/modules/account-personalize/constants/timeouts'
import usePrivacyPoolsAccountPersonalize from '@common/modules/account-personalize/hooks/usePrivacyPoolsAccountPersonalize'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

// Finding the next unused account derives the accounts page by page
const PREPARE_ACCOUNTS_TIMEOUT_MS = 30_000
// The loading state stays up at least this long, so it reads as a step rather than a
// flicker where preparing is quick (the extension) or already done (e.g. hardware wallets)
const MIN_LOADING_MS = 1000
// ...and at most this long while waiting for accounts, after which the screen shows that
// there are none (and fills in, should they still arrive)
const MAX_LOADING_MS = 5000

const selectReadyToAddAccounts = (state: AllControllersMappingType['AccountPickerController']) =>
  state.readyToAddAccounts
// The already added accounts deselected on the picker, removed once the user proceeds
const selectReadyToRemoveAccounts = (state: AllControllersMappingType['AccountPickerController']) =>
  state.readyToRemoveAccounts
const selectSubType = (state: AllControllersMappingType['AccountPickerController']) => state.subType
const selectIsFromNewSeed = (state: AllControllersMappingType['AccountPickerController']) =>
  state.isFromNewSeed
const selectReadyToUpdateKeysAccountAddrs = (
  state: AllControllersMappingType['AccountPickerController']
) => state.readyToUpdateKeysAccountAddrs
// Set up by a flow that only sets the picker up, and not started yet
const selectIsWaitingToStart = (state: AllControllersMappingType['AccountPickerController']) =>
  (!!state.initParams && !state.isInitialized && !state.readyToAddAccounts.length) ||
  (!!state.privacyPoolsInitParams && !state.privacyPoolsAccountToAdd)
const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts
const selectAddAccountsStatus = (state: AllControllersMappingType['AccountPickerController']) =>
  state.addAccountsStatus

/**
 * Where the flow goes on once the accounts are added: "Ambire Wallet is ready to use" greets only
 * the wallet's first accounts, the rest go on to the dashboard. Told by the wallet before adding,
 * as the accounts state lags behind the reply.
 */
const splitAddrs = (joinedAddrs: string) => (joinedAddrs ? joinedAddrs.split(',') : [])

const getNextRoute = (walletAccounts: Account[], namedAccounts: Account[]) => {
  const namedAddrs = new Set(namedAccounts.map(({ addr }) => addr))
  const hadAccounts = walletAccounts.some(({ addr }) => !namedAddrs.has(addr))

  return hadAccounts ? '/' : undefined
}

/**
 * The personalize step of every account adding flow: shows the accounts the flow prepared
 * (or prepares them, see below), lets the user name them, and adds them once the user
 * proceeds. Nothing is added before - going back only resets the flow. A Safe that Safe create
 * found in the wallet already is only named here.
 * The already added accounts deselected on the picker are listed too, and removed on proceeding
 * as well. A Privacy Pools account is personalized the same way, by
 * `usePrivacyPoolsAccountPersonalize`.
 */
export default function useAccountPersonalize() {
  const { t } = useTranslation()
  const { goToNextRoute, safeCreateDraft } = useOnboardingNavigation()
  const { dispatch: mainDispatch } = useController('MainController')
  const privacyPools = usePrivacyPoolsAccountPersonalize()
  const privacyPoolsAccount = privacyPools.account
  const { state: readyToAddAccounts, dispatchAndWait: accountPickerDispatchAndWait } =
    useController('AccountPickerController', selectReadyToAddAccounts)
  const { state: readyToRemoveAccounts } = useController(
    'AccountPickerController',
    selectReadyToRemoveAccounts
  )
  const { state: subType } = useController('AccountPickerController', selectSubType)
  const { state: isFromNewSeed } = useController('AccountPickerController', selectIsFromNewSeed)
  const { state: readyToUpdateKeysAccountAddrs } = useController(
    'AccountPickerController',
    selectReadyToUpdateKeysAccountAddrs
  )
  const { state: isWaitingToStart } = useController(
    'AccountPickerController',
    selectIsWaitingToStart
  )
  const { state: accounts, dispatch: accountsDispatch } = useController(
    'AccountsController',
    selectAccounts
  )
  // Safe create found its Safe in the wallet already, so it is only shown here, and the way
  // back to Safe create stays open
  const existingSafeAddr = safeCreateDraft?.isAlreadyInWallet ? safeCreateDraft.safeAddress : null
  const isExistingSafeMode = !!existingSafeAddr
  const existingSafeAccounts = useMemo(
    () => accounts.filter(({ addr }) => addr.toLowerCase() === existingSafeAddr?.toLowerCase()),
    [accounts, existingSafeAddr]
  )
  // The Safe found in the wallet, or what the flow prepared
  const accountsToName = isExistingSafeMode ? existingSafeAccounts : readyToAddAccounts
  const accountsToRemove = readyToRemoveAccounts

  const [prepareResult, setPrepareResult] = useState<{ preparedCount: number } | 'failed' | null>(
    null
  )
  const [hasMinLoadingPassed, setHasMinLoadingPassed] = useState(false)
  const [hasMaxLoadingPassed, setHasMaxLoadingPassed] = useState(false)
  // A new run starts once another flow sets the picker up while the screen is up - on web the
  // popup only focuses this tab when it is on personalize already
  const [prepareRun, setPrepareRun] = useState(0)
  const startedPrepareRun = useRef<number | null>(null)
  const hasShownPreparedAccounts = useRef(false)
  const [isAdding, setIsAdding] = useState(false)
  // Kept once added: where the flow ends in the popup rather than here (web tabs), the
  // screen stays up and shows them as added
  const [addedAccounts, setAddedAccounts] = useState<Account[] | null>(null)
  const [removedAccounts, setRemovedAccounts] = useState<Account[]>([])

  const { control, getValues, setValue, reset } = useForm({
    defaultValues: { accounts: accountsToName }
  })
  const { fields } = useFieldArray({ control, name: 'accounts' })

  // Create, a recovery phrase, a private key and a Privacy Pools account only set the picker up,
  // so it is started here, once per run. The controller decides whether to start, as the state
  // here can lag behind the flow.
  useEffect(() => {
    if (startedPrepareRun.current === prepareRun || isExistingSafeMode) return

    startedPrepareRun.current = prepareRun
    const isCurrentRun = () => startedPrepareRun.current === prepareRun
    accountPickerDispatchAndWait(
      { type: 'method', params: { method: 'initIfNotStarted', args: [] } },
      PREPARE_ACCOUNTS_TIMEOUT_MS
    )
      .then((preparedCount: number) => {
        if (isCurrentRun()) setPrepareResult({ preparedCount })
      })
      .catch((error) => {
        // The controller reports its own failures, here the screen only stops loading
        console.error('Failed to prepare the accounts', error)
        if (isCurrentRun()) setPrepareResult('failed')
      })
  }, [accountPickerDispatchAndWait, isExistingSafeMode, prepareRun])

  useEffect(() => {
    if (readyToAddAccounts.length || readyToRemoveAccounts.length || privacyPoolsAccount)
      hasShownPreparedAccounts.current = true
  }, [readyToAddAccounts.length, readyToRemoveAccounts.length, privacyPoolsAccount])

  // The picker was set up anew after this run's accounts were prepared, so the step starts over,
  // also from the done view a web tab keeps showing. Waiting for them to show first keeps a
  // lagging state from restarting the run it belongs to.
  useEffect(() => {
    if (!isWaitingToStart || !hasShownPreparedAccounts.current || isAdding) return

    hasShownPreparedAccounts.current = false
    setAddedAccounts(null)
    setRemovedAccounts([])
    setPrepareResult(null)
    setHasMinLoadingPassed(false)
    setHasMaxLoadingPassed(false)
    setPrepareRun((run) => run + 1)
  }, [isWaitingToStart, isAdding])

  useEffect(() => {
    const minTimeout = setTimeout(() => setHasMinLoadingPassed(true), MIN_LOADING_MS)
    const maxTimeout = setTimeout(() => setHasMaxLoadingPassed(true), MAX_LOADING_MS)

    return () => {
      clearTimeout(minTimeout)
      clearTimeout(maxTimeout)
    }
  }, [prepareRun])

  // Until the reply, then until the accounts it reports reach the state - the reply can come
  // first (mobile holds updates back while a screen transition runs)
  const preparedCount = prepareResult === 'failed' ? 0 : prepareResult?.preparedCount
  const isPreparing =
    !isExistingSafeMode && !privacyPoolsAccount && !readyToAddAccounts.length && preparedCount !== 0
  const isLoading = !hasMinLoadingPassed || (isPreparing && !hasMaxLoadingPassed)

  // Every controller update hands over a new list, so the form follows the addresses instead -
  // resetting it remounts the cards, which closes a rename the user is in the middle of
  const accountsToNameAddrs = accountsToName.map(({ addr }) => addr).join(',')
  const accountsToNameRef = useRef(accountsToName)
  useEffect(() => {
    accountsToNameRef.current = accountsToName
  }, [accountsToName])

  // The prepared accounts the wallet has already (e.g. a sync of accounts this device has too),
  // apart by whether they get a new key. Kept from before adding, which puts all of them in the
  // wallet (and the picker resets) while the screen is still up.
  const inWalletAddrs = isExistingSafeMode
    ? []
    : accountsToName
        .filter(({ addr }) => accounts.some((account) => account.addr === addr))
        .map(({ addr }) => addr)
  const updatingKeysKey = inWalletAddrs
    .filter((addr) => readyToUpdateKeysAccountAddrs.includes(addr))
    .join(',')
  const alreadyAddedKey = inWalletAddrs
    .filter((addr) => !readyToUpdateKeysAccountAddrs.includes(addr))
    .join(',')
  const [keptKeys, setKeptKeys] = useState({ updatingKeysKey, alreadyAddedKey })
  const haveKeysChanged =
    keptKeys.updatingKeysKey !== updatingKeysKey || keptKeys.alreadyAddedKey !== alreadyAddedKey
  if (!isAdding && !addedAccounts && haveKeysChanged) {
    setKeptKeys({ updatingKeysKey, alreadyAddedKey })
  }
  const updatingKeysAddrs = useMemo(
    () => splitAddrs(keptKeys.updatingKeysKey),
    [keptKeys.updatingKeysKey]
  )
  const alreadyAddedAddrs = useMemo(
    () => splitAddrs(keptKeys.alreadyAddedKey),
    [keptKeys.alreadyAddedKey]
  )

  // The prepared accounts change when more are added from the picker. The names the
  // user gave the ones already there are kept.
  useEffect(() => {
    if (isAdding || addedAccounts) return

    const namedAccounts = getValues('accounts')
    if (namedAccounts.map(({ addr }) => addr).join(',') === accountsToNameAddrs) return

    reset({
      accounts: accountsToNameRef.current.map(
        (account) => namedAccounts.find((named) => named.addr === account.addr) || account
      )
    })
  }, [accountsToNameAddrs, isAdding, addedAccounts, getValues, reset])

  // Only renames the account in the form - the names are saved with the accounts on Proceed
  const handleSaveAccountName = useCallback(
    async (addr: Account['addr'], label: string) => {
      const index = getValues('accounts').findIndex((account) => account.addr === addr)
      if (index === -1) throw new Error('The account to rename is missing from the form')

      setValue(`accounts.${index}.preferences.label`, label)
    },
    [getValues, setValue]
  )

  // Where the flow goes on depends on the accounts just added, so the latest one is read
  const goToNextRouteRef = useRef(goToNextRoute)
  useEffect(() => {
    goToNextRouteRef.current = goToNextRoute
  }, [goToNextRoute])

  // The button disables on re-render, so a second press landing before it would add the
  // accounts twice - a ref, as it is set before that render
  const isProceedingRef = useRef(false)
  const { state: addAccountsStatus } = useController(
    'AccountPickerController',
    selectAddAccountsStatus
  )
  // Read once adding outlasts the wait for its reply, after the await
  const addAccountsStatusRef = useRef(addAccountsStatus)
  const accountsRef = useRef(accounts)
  const preparedRef = useRef({ readyToAddAccounts, readyToRemoveAccounts })
  // Called with how adding ended, or with `null` once the screen is gone
  const resolveAddingDoneRef = useRef<((status: typeof addAccountsStatus | null) => void) | null>(
    null
  )
  useEffect(() => {
    accountsRef.current = accounts
  }, [accounts])
  // Before the effect below, so a Proceed it resumes reads the same update
  useEffect(() => {
    preparedRef.current = { readyToAddAccounts, readyToRemoveAccounts }
  }, [readyToAddAccounts, readyToRemoveAccounts])
  // Tells a Proceed still waiting how adding ended, once the picker is no longer busy with it
  useEffect(() => {
    addAccountsStatusRef.current = addAccountsStatus
    if (addAccountsStatus === 'LOADING') return

    resolveAddingDoneRef.current?.(addAccountsStatus)
    resolveAddingDoneRef.current = null
  }, [addAccountsStatus])
  // A Proceed still waiting stops with the screen, rather than waiting for good
  useEffect(
    () => () => {
      resolveAddingDoneRef.current?.(null)
      resolveAddingDoneRef.current = null
    },
    []
  )

  const finishAdding = useCallback(
    (
      namedAccounts: Account[],
      removedAccounts: Account[],
      nextRoute: ReturnType<typeof getNextRoute>
    ) => {
      setRemovedAccounts(removedAccounts)
      setAddedAccounts(namedAccounts)
      goToNextRouteRef.current(nextRoute)
    },
    []
  )

  const handleProceed = useCallback(async () => {
    if (isProceedingRef.current) return
    isProceedingRef.current = true

    const namedAccounts = getValues('accounts')
    const names = namedAccounts.map(({ addr, preferences }) => ({ addr, preferences }))
    const nextRoute = getNextRoute(accountsRef.current, namedAccounts)
    // Nothing to add - the names are saved, and the dashboard opens on the Safe. The screen
    // stays usable, as on web the dashboard opens in the popup and this tab stays up
    if (existingSafeAddr) {
      accountsDispatch({
        type: 'method',
        params: { method: 'updateAccountPreferences', args: [names] }
      })
      mainDispatch({
        type: 'method',
        params: { method: 'selectAccount', args: [existingSafeAddr] }
      })
      isProceedingRef.current = false
      goToNextRouteRef.current('/')
      return
    }

    setIsAdding(true)
    try {
      await accountPickerDispatchAndWait(
        { type: 'method', params: { method: 'addPreparedAccounts', args: [names] } },
        ADD_ACCOUNTS_TIMEOUT_MS
      )
      finishAdding(namedAccounts, accountsToRemove, nextRoute)
    } catch (error) {
      if (error instanceof ReplyTimeoutError) {
        // Unexpected, but the picker can still be adding them (e.g. on a slow connection), so
        // the screen keeps showing it rather than offering to add them again
        captureException(error)
        const endStatus =
          addAccountsStatusRef.current === 'LOADING'
            ? await new Promise<typeof addAccountsStatus | null>((resolve) => {
                resolveAddingDoneRef.current = resolve
              })
            : addAccountsStatusRef.current
        if (!endStatus) return

        // Done once the picker drops what it prepared, which it does in the same update that
        // ends adding - a failure keeps them. The accounts in the wallet tell it too, but
        // their update can come later.
        const { readyToAddAccounts: toAdd, readyToRemoveAccounts: toRemove } = preparedRef.current
        const walletAddrs = new Set(accountsRef.current.map(({ addr }) => addr))
        const isAdded =
          endStatus === 'SUCCESS' ||
          (!toAdd.length && !toRemove.length) ||
          (namedAccounts.every(({ addr }) => walletAddrs.has(addr)) &&
            accountsToRemove.every(({ addr }) => !walletAddrs.has(addr)))
        if (isAdded) finishAdding(namedAccounts, accountsToRemove, nextRoute)
        // Otherwise it failed, which the controller reports itself
      } else {
        // The controller reports its own failures, here the button only becomes usable again
        console.error('Failed to add the accounts', error)
      }
    }
    isProceedingRef.current = false
    setIsAdding(false)
  }, [
    existingSafeAddr,
    mainDispatch,
    getValues,
    accountsDispatch,
    accountPickerDispatchAndWait,
    accountsToRemove,
    finishAdding
  ])

  const isRemovalOnly = !fields.length && !!accountsToRemove.length
  const updatingKeysCount = fields.filter(({ addr }) => updatingKeysAddrs.includes(addr)).length
  const newAccountsCount = fields.filter(
    ({ addr }) => !alreadyAddedAddrs.includes(addr) && !updatingKeysAddrs.includes(addr)
  ).length
  // Nothing new, only names of accounts the wallet has to update
  const isAlreadyAddedOnly =
    !!fields.length && !newAccountsCount && !updatingKeysCount && !accountsToRemove.length
  // No new accounts, but new keys for some the wallet has
  const isUpdatingKeysOnly = !newAccountsCount && !!updatingKeysCount && !accountsToRemove.length
  // Removing only changes what was picked already, so there is nothing more to pick
  const canAddMore = !isExistingSafeMode && !addedAccounts && !isLoading && !isRemovalOnly

  const getTitle = () => {
    // A blank title while loading: the header (and its height) shows only with a title or a
    // back arrow
    if (isLoading) return ' '
    if (isExistingSafeMode) return t('Already in your wallet')
    if (isRemovalOnly)
      return accountsToRemove.length > 1 ? t('Remove accounts') : t('Remove account')
    if (accountsToRemove.length || isUpdatingKeysOnly) return t('Review changes')
    if (privacyPoolsAccount) return t('Personalize account')
    if (!fields.length) return t('No new accounts added')
    if (isAlreadyAddedOnly) return t('Already in your wallet')

    return fields.length > 1 ? t('Personalize accounts') : t('Personalize account')
  }

  // The line above the accounts. Removing says so first, as a long list of accounts to add would hide it
  const getIntroText = () => {
    if (isExistingSafeMode) return null
    if (accountsToRemove.length)
      return t('You deselected accounts you already have. They will be taken out of Ambire.')
    if (privacyPoolsAccount || fields.length === 1)
      return t('Give your account a name you’ll recognize. You can rename it later.')
    if (fields.length)
      return t('Give your accounts names you’ll recognize. You can rename them later.')

    return null
  }

  // Made by the flow rather than imported: a new recovery phrase, a Safe or a Privacy Pools account
  const isNewAccount =
    isFromNewSeed || (!!safeCreateDraft && !isExistingSafeMode) || !!privacyPoolsAccount

  const getProceedText = () => {
    if (isExistingSafeMode) return t('Open dashboard')
    if (isRemovalOnly) {
      if (isAdding) return t('Removing...')

      return accountsToRemove.length > 1
        ? t('Remove {{count}} accounts', { count: accountsToRemove.length })
        : t('Remove 1 account')
    }
    if (accountsToRemove.length) {
      if (isAdding) return t('Updating...')

      const updateCount = newAccountsCount + updatingKeysCount + accountsToRemove.length
      return updateCount === 1
        ? t('Update 1 account')
        : t('Update {{count}} accounts', { count: updateCount })
    }
    if (isAlreadyAddedOnly) return isAdding ? t('Saving...') : t('Done')
    if (isUpdatingKeysOnly) {
      if (isAdding) return t('Updating...')

      return updatingKeysCount === 1
        ? t('Update 1 account')
        : t('Update {{count}} accounts', { count: updatingKeysCount })
    }
    if (isNewAccount) {
      if (isAdding || privacyPools.isAdding) return t('Creating...')

      // A Privacy Pools account is shown instead of the fields
      const createCount = privacyPoolsAccount ? 1 : fields.length
      return createCount === 1
        ? t('Create 1 account')
        : t('Create {{count}} accounts', { count: createCount })
    }
    if (isAdding) return t('Adding...')

    return newAccountsCount === 1
      ? t('Add 1 account')
      : t('Add {{count}} accounts', { count: newAccountsCount })
  }

  return {
    control,
    fields,
    // Listed apart from the new accounts
    updatingKeysAddrs,
    alreadyAddedAddrs,
    isLoading,
    // No way back while loading
    hasBackButton: !isLoading,
    isAdding: isAdding || privacyPools.isAdding,
    addedAccounts,
    accountsToRemove,
    removedAccounts,
    isRemovalOnly,
    canProceed: privacyPoolsAccount
      ? privacyPools.canProceed
      : (!!fields.length || !!accountsToRemove.length) && !isAdding,
    handleSaveAccountName,
    handleProceed: privacyPoolsAccount ? privacyPools.handleProceed : handleProceed,
    // Shown instead of the accounts, when the flow adds a Privacy Pools account
    privacyPoolsAccount,
    addedPrivacyPoolsAccount: privacyPools.addedAccount,
    handleSavePrivacyPoolsAccountName: privacyPools.handleSaveName,
    title: getTitle(),
    proceedText: getProceedText(),
    introText: getIntroText(),
    // Removing deletes nothing that can't be brought back, which the user should know
    removalNote:
      subType === 'seed'
        ? t(
            'Removing only takes an account out of Ambire. Its funds stay where they are, and you can add it back at any time from this recovery phrase.'
          )
        : subType === 'hw'
          ? t(
              'Removing only takes an account out of Ambire. Its funds stay where they are, and you can add it back at any time from this hardware wallet.'
            )
          : t(
              'Removing only takes an account out of Ambire. Its funds stay where they are, and you can add it back at any time.'
            ),
    // Preparing failed, every account was deselected on the picker, or the prepared accounts
    // are gone (the app or browser was restarted) - nothing to add, only to go back from
    noAccountsText:
      prepareResult === 'failed'
        ? t("We couldn't load your accounts. Please go back and try again.")
        : t('There are no accounts to add. Go back to select the accounts you want to add.'),
    // Only a recovery phrase or a hardware wallet has more accounts to pick from
    addMoreText:
      canAddMore && subType === 'seed'
        ? t('Add more from this recovery phrase')
        : canAddMore && subType === 'hw'
          ? t('Add more from this hardware wallet')
          : null
  }
}
