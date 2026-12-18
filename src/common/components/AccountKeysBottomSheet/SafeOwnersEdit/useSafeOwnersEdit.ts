import { getAddress, isAddress } from 'ethers'
import { useCallback, useMemo, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'

import { Account } from '@ambire-common/interfaces/account'
import { Hex } from '@ambire-common/interfaces/hex'
import { isAllowedSafeOwner, SafeOwnerGroup } from '@ambire-common/libs/safe/ownerChanges'
import { Validation } from '@ambire-common/services/validations'
import { getAddressFromAddressState } from '@ambire-common/utils/domains'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useSafeApiSetting from '@common/hooks/useSafeApiSetting'
import useToast from '@common/hooks/useToast'
import useSafeOwnerDetails from '@common/modules/auth/hooks/useSafeOwnerDetails'
import {
  getDuplicateOwnerIndexes,
  getOwnerFieldValue
} from '@common/modules/auth/hooks/useSafeCreate/helpers'
import { playHaptic } from '@common/services/haptics'

import {
  getSafeOwnerChanges,
  hasAnySafeOwnerChangeCall,
  parseList,
  SentSafeOwnerChange,
  toChainIdsKey
} from './helpers'
import useAddSafeOwnerChangeRequests from './useAddSafeOwnerChangeRequests'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { SafeCreateFormValues } from '@common/modules/auth/hooks/useSafeCreate/helpers'

const MIN_REQUIRED_CONFIRMATIONS = 1

const isSameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

type Params = {
  /** The Safe whose owners are edited */
  account: Account
  /** The networks being edited, with the owners and approvals needed they had when opened */
  group: SafeOwnerGroup
  /** Called once the requests for the chosen networks are sent to be added, with what they change */
  onRequestsAdded: (change: SentSafeOwnerChange) => void
}

/**
 * The state of the owners edit screen of a Safe: the owners to remove and to add, the
 * approvals needed and the networks to change, for one group of networks that share the
 * same owners. Adds a request for each chosen network that changes the Safe there.
 */
const useSafeOwnersEdit = ({ account, group, onRequestsAdded }: Params) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const getOwnerDetails = useSafeOwnerDetails()
  const { isSafeApiEnabled } = useSafeApiSetting()
  const selectSafeStates = useCallback(
    (state: AllControllersMappingType['AccountsController']) =>
      state.accountStates?.[account.addr] ?? null,
    [account.addr]
  )
  const { state: safeStates } = useController('AccountsController', selectSafeStates)
  // The networks where an owner change of the Safe isn't done yet: one waiting to be signed,
  // e.g. added before, or made in the Safe app, or one sent that isn't confirmed yet
  const selectRequestedChangeChainIdsKey = useCallback(
    (state: AllControllersMappingType['RequestsController']) => {
      const chainIds: string[] = []
      state.userRequests.forEach((request) => {
        if (request.kind !== 'calls' || !isSameAddress(request.meta.accountAddr, account.addr))
          return
        if (hasAnySafeOwnerChangeCall(account.addr, request.signAccountOp.accountOp.calls))
          chainIds.push(request.meta.chainId.toString())
      })
      state.userRequestsWaitingAccountSwitch.forEach((request) => {
        if (request.kind !== 'calls' || !isSameAddress(request.meta.accountAddr, account.addr))
          return
        if (hasAnySafeOwnerChangeCall(account.addr, request.calls))
          chainIds.push(request.meta.chainId.toString())
      })

      return toChainIdsKey(chainIds)
    },
    [account.addr]
  )
  const selectSentChangeChainIdsKey = useCallback(
    (state: AllControllersMappingType['ActivityController']) =>
      toChainIdsKey(
        (state.broadcastedButNotConfirmed[account.addr] || [])
          .filter((accountOp) => hasAnySafeOwnerChangeCall(account.addr, accountOp.calls))
          .map((accountOp) => accountOp.chainId.toString())
      ),
    [account.addr]
  )
  const { state: requestedChangeChainIdsKey } = useController(
    'RequestsController',
    selectRequestedChangeChainIdsKey
  )
  const { state: sentChangeChainIdsKey } = useController(
    'ActivityController',
    selectSentChangeChainIdsKey
  )
  const addRequests = useAddSafeOwnerChangeRequests(account.addr)
  const [removedOwners, setRemovedOwners] = useState<string[]>([])
  const [selectedRequiredConfirmations, setSelectedRequiredConfirmations] = useState(
    group.threshold
  )
  const [isWholeGroup, setIsWholeGroup] = useState(true)
  const [selectedChainIds, setSelectedChainIds] = useState<bigint[]>(group.chainIds)

  // The new owners use the fields of Safe create, so they're picked and checked the same way
  const {
    control,
    setValue,
    trigger,
    formState: { isValid: areAllOwnerFieldsValid }
  } = useForm<SafeCreateFormValues>({ mode: 'all', defaultValues: { owners: [] } })
  const { fields, append, remove } = useFieldArray({ control, name: 'owners' })
  const ownerFieldStates = useWatch({ control, name: 'owners' })

  const ownerFieldAddresses = useMemo(
    () => ownerFieldStates.map((ownerFieldState) => getAddressFromAddressState(ownerFieldState)),
    [ownerFieldStates]
  )
  const duplicateOwnerIndexes = useMemo(
    () => getDuplicateOwnerIndexes(ownerFieldAddresses),
    [ownerFieldAddresses]
  )

  /** What each new owner field shows on top of its address validation, see Safe create */
  const ownerFieldValidations = useMemo<(Validation | null)[]>(
    () =>
      ownerFieldAddresses.map((address, index) => {
        if (duplicateOwnerIndexes.includes(index))
          return { severity: 'error', message: t('You already entered this owner.') }
        if (!isAddress(address)) return null
        // Also an owner the user is removing, who stays an owner by undoing the removal
        if (group.owners.some((owner) => isSameAddress(owner, address)))
          return { severity: 'error', message: t('This address is already an owner.') }
        // Safe refuses itself as its own owner, so the whole change would fail
        if (isSameAddress(address, account.addr))
          return { severity: 'error', message: t("A Safe account can't be its own owner.") }
        if (!isAllowedSafeOwner(address))
          return {
            severity: 'error',
            message: t('This address cannot be an owner of a Safe account.')
          }

        return null
      }),
    [ownerFieldAddresses, duplicateOwnerIndexes, group.owners, account.addr, t]
  )

  /** The address each field adds as an owner, or null for an empty, invalid or repeated one */
  const newOwnerAddressesByField = useMemo<(Hex | null)[]>(
    () =>
      ownerFieldAddresses.map((address, index) => {
        if (ownerFieldStates[index]?.isDomainResolving) return null
        if (!isAddress(address) || ownerFieldValidations[index]) return null

        return getAddress(address) as Hex
      }),
    [ownerFieldAddresses, ownerFieldStates, ownerFieldValidations]
  )
  const newOwnerAddresses = useMemo(
    () => newOwnerAddressesByField.filter((address): address is Hex => !!address),
    [newOwnerAddressesByField]
  )

  // The current owners are never offered in the new owner fields, and neither is the Safe
  const hiddenAddressesByField = useMemo(
    () =>
      newOwnerAddressesByField.map((_, index) => [
        ...group.owners,
        account.addr,
        ...newOwnerAddressesByField.filter(
          (address, otherIndex): address is Hex => !!address && otherIndex !== index
        )
      ]),
    [newOwnerAddressesByField, group.owners, account.addr]
  )

  const keptOwners = useMemo(
    () =>
      group.owners.filter(
        (owner) => !removedOwners.some((removedOwner) => isSameAddress(removedOwner, owner))
      ),
    [group.owners, removedOwners]
  )
  const ownersCount = keptOwners.length + newOwnerAddresses.length

  // A new field only once every field has an owner, so there is never more than one to fill
  const canAddOwnerField = newOwnerAddressesByField.every((address) => !!address)
  const addOwnerField = useCallback(() => {
    if (!canAddOwnerField) return

    playHaptic('tap')
    append(getOwnerFieldValue(''))
  }, [canAddOwnerField, append])

  const isOwnerRemoved = useCallback(
    (owner: string) => removedOwners.some((removedOwner) => isSameAddress(removedOwner, owner)),
    [removedOwners]
  )
  // A Safe needs at least one owner, so the last one left can't be removed
  const canRemoveOwner = ownersCount > 1
  const toggleOwnerRemoval = useCallback(
    (owner: string) => {
      if (isOwnerRemoved(owner)) {
        setRemovedOwners((prev) =>
          prev.filter((removedOwner) => !isSameAddress(removedOwner, owner))
        )
        return
      }
      if (!canRemoveOwner) return

      playHaptic('selection')
      setRemovedOwners((prev) => [...prev, owner])
    },
    [canRemoveOwner, isOwnerRemoved]
  )

  // Kept within [1, owners count] even when owners are removed after the value was picked
  const requiredConfirmations = Math.max(
    MIN_REQUIRED_CONFIRMATIONS,
    Math.min(selectedRequiredConfirmations, ownersCount)
  )
  const canDecreaseRequiredConfirmations = requiredConfirmations > MIN_REQUIRED_CONFIRMATIONS
  const canIncreaseRequiredConfirmations = requiredConfirmations < ownersCount
  const handleDecreaseRequiredConfirmations = useCallback(() => {
    if (!canDecreaseRequiredConfirmations) return

    setSelectedRequiredConfirmations(requiredConfirmations - 1)
  }, [canDecreaseRequiredConfirmations, requiredConfirmations])
  const handleIncreaseRequiredConfirmations = useCallback(() => {
    if (!canIncreaseRequiredConfirmations) return

    setSelectedRequiredConfirmations(requiredConfirmations + 1)
  }, [canIncreaseRequiredConfirmations, requiredConfirmations])

  const toggleNetwork = useCallback((chainId: bigint) => {
    setSelectedChainIds((prev) =>
      prev.includes(chainId) ? prev.filter((id) => id !== chainId) : [...prev, chainId]
    )
  }, [])
  // In the order of the group, whatever order the user picked them in
  const chainIdsToChange = useMemo(
    () =>
      isWholeGroup ? group.chainIds : group.chainIds.filter((id) => selectedChainIds.includes(id)),
    [isWholeGroup, group.chainIds, selectedChainIds]
  )
  const leftOutNetworksCount = group.chainIds.length - chainIdsToChange.length

  // A new change is built on the owners the Safe has now, so it would fail after one that isn't
  // done yet. When added to the same network, it's even sent with it, in the same transaction
  const unfinishedChangeChainIds = useMemo(() => {
    const chainIds = [
      ...parseList<string>(requestedChangeChainIdsKey),
      ...parseList<string>(sentChangeChainIdsKey)
    ]

    return group.chainIds.filter((chainId) => chainIds.includes(chainId.toString()))
  }, [requestedChangeChainIdsKey, sentChangeChainIdsKey, group.chainIds])
  const hasUnfinishedChangeOnChosenNetworks = chainIdsToChange.some((chainId) =>
    unfinishedChangeChainIds.includes(chainId)
  )

  // The change is approved by the Safe as it is now, so its current owners and approvals count
  const currentOwnersWhoCanSignCount = useMemo(
    () => group.owners.filter((owner) => getOwnerDetails(owner as Hex).canSign).length,
    [group.owners, getOwnerDetails]
  )
  // As on the sign screen: with sync off, the change can't reach the owners who sign elsewhere
  const shouldShowSyncOffAlert =
    !isSafeApiEnabled &&
    currentOwnersWhoCanSignCount > 0 &&
    currentOwnersWhoCanSignCount < group.threshold

  // What the user can still sign for the Safe once the change goes through. The change is
  // allowed either way, as giving the Safe to other owners can be what the user wants
  const nextOwnersWhoCanSignCount = useMemo(
    () =>
      [...keptOwners, ...newOwnerAddresses].filter((owner) => getOwnerDetails(owner as Hex).canSign)
        .length,
    [keptOwners, newOwnerAddresses, getOwnerDetails]
  )
  const hasOwnerChanges = !!removedOwners.length || !!newOwnerAddresses.length
  const willLoseAllSigners = hasOwnerChanges && nextOwnersWhoCanSignCount === 0
  // Only when the user approves alone now, as otherwise other owners already approve too
  const willNeedOtherOwners =
    !willLoseAllSigners &&
    currentOwnersWhoCanSignCount >= group.threshold &&
    nextOwnersWhoCanSignCount < requiredConfirmations

  const hasChanges = hasOwnerChanges || requiredConfirmations !== group.threshold
  const isReviewDisabled =
    !hasChanges ||
    // A Safe needs at least one owner, also when the new owner was the last one left
    ownersCount < 1 ||
    !chainIdsToChange.length ||
    !areAllOwnerFieldsValid ||
    !!duplicateOwnerIndexes.length ||
    shouldShowSyncOffAlert ||
    hasUnfinishedChangeOnChosenNetworks

  const handleReview = useCallback(() => {
    if (isReviewDisabled) return

    try {
      const target = {
        owners: [...keptOwners, ...newOwnerAddresses],
        threshold: requiredConfirmations
      }
      // The Safe may already be as requested on some networks, e.g. changed from another device
      const changes = getSafeOwnerChanges({
        safeAddr: account.addr,
        safeStates,
        chainIds: chainIdsToChange,
        target
      })
      if (!changes.length) {
        playHaptic('warning')
        addToast(t('These networks already have these owners and approvals.'))
        return
      }

      addRequests(changes)
      playHaptic('commit')
      onRequestsAdded({
        previous: { owners: group.owners, threshold: group.threshold },
        target,
        changes
      })
    } catch (error) {
      console.error('Failed to prepare the Safe owner changes', error)
      captureException(error)
      playHaptic('error')
      addToast(t("We couldn't prepare the owner changes. Please try again."), { type: 'error' })
    }
  }, [
    isReviewDisabled,
    keptOwners,
    newOwnerAddresses,
    requiredConfirmations,
    chainIdsToChange,
    safeStates,
    account.addr,
    group.owners,
    group.threshold,
    addRequests,
    onRequestsAdded,
    addToast,
    t
  ])

  return {
    control,
    setValue,
    trigger,
    ownerFields: fields,
    removeOwnerField: remove,
    addOwnerField,
    canAddOwnerField,
    ownerFieldValidations,
    hiddenAddressesByField,
    isOwnerRemoved,
    canRemoveOwner,
    toggleOwnerRemoval,
    ownersCount,
    requiredConfirmations,
    canDecreaseRequiredConfirmations,
    canIncreaseRequiredConfirmations,
    handleDecreaseRequiredConfirmations,
    handleIncreaseRequiredConfirmations,
    isWholeGroup,
    setIsWholeGroup,
    selectedChainIds,
    toggleNetwork,
    chainIdsToChange,
    leftOutNetworksCount,
    unfinishedChangeChainIds,
    shouldShowSyncOffAlert,
    willLoseAllSigners,
    willNeedOtherOwners,
    isReviewDisabled,
    handleReview
  }
}

export default useSafeOwnersEdit
