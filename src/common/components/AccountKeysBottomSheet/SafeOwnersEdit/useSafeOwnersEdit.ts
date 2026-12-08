import { getAddress, isAddress } from 'ethers'
import { useCallback, useMemo, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'

import { Account } from '@ambire-common/interfaces/account'
import { Hex } from '@ambire-common/interfaces/hex'
import { getSafeOwnerChangeCalls, SafeOwnerGroup } from '@ambire-common/libs/safe/ownerChanges'
import { isAllowedSafeOwner } from '@ambire-common/libs/safe/safe'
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
  getOwnerFieldValue,
  SafeCreateFormValues
} from '@common/modules/auth/hooks/useSafeCreate/useSafeCreate'
import { playHaptic } from '@common/services/haptics'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const MIN_REQUIRED_CONFIRMATIONS = 1

const isSameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

type Params = {
  /** The Safe whose owners are edited */
  account: Account
  /** The networks being edited, with the owners and approvals needed they had when opened */
  group: SafeOwnerGroup
  /** Called once the requests for the chosen networks are sent to be added */
  onRequestsAdded: () => void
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
  const { dispatch: requestsDispatch } = useController('RequestsController')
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

  const hasChanges =
    !!removedOwners.length ||
    !!newOwnerAddresses.length ||
    requiredConfirmations !== group.threshold
  const isReviewDisabled =
    !hasChanges ||
    !chainIdsToChange.length ||
    !areAllOwnerFieldsValid ||
    !!duplicateOwnerIndexes.length ||
    shouldShowSyncOffAlert

  const handleReview = useCallback(() => {
    if (isReviewDisabled) return

    try {
      const nextOwnerSetup = {
        owners: [...keptOwners, ...newOwnerAddresses],
        threshold: requiredConfirmations
      }
      // From each network's own state: the owners of a group are the same, but their order in
      // the Safe, which removing an owner depends on, can differ between networks
      const callsByNetwork = chainIdsToChange.map((chainId) => {
        const networkState = safeStates?.[chainId.toString()]
        if (!networkState?.isDeployed)
          throw new Error(`Safe owners edit: no state of the Safe on chain ${chainId}`)

        const calls = getSafeOwnerChangeCalls({
          safeAddr: account.addr,
          current: { owners: networkState.associatedKeys, threshold: networkState.threshold },
          next: nextOwnerSetup
        })
        return { chainId, calls }
      })

      // The Safe may already be as requested there, e.g. changed from another device
      const changesByNetwork = callsByNetwork.filter(({ calls }) => !!calls.length)
      if (!changesByNetwork.length) {
        addToast(t('These networks already have these owners and approvals.'))
        return
      }

      // In order, so if the Safe isn't selected the first request asks to switch to it and the
      // others wait for that same switch, see the RequestsController
      changesByNetwork.forEach(({ chainId, calls }) => {
        requestsDispatch({
          type: 'method',
          params: {
            method: 'build',
            args: [
              {
                type: 'calls',
                params: {
                  allowAccountSwitch: true,
                  userRequestParams: { calls, meta: { chainId, accountAddr: account.addr } }
                }
              }
            ]
          }
        })
      })

      playHaptic('commit')
      onRequestsAdded()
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
    requestsDispatch,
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
    shouldShowSyncOffAlert,
    isReviewDisabled,
    handleReview
  }
}

export default useSafeOwnersEdit
