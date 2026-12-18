import React, { useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import { Hex } from '@ambire-common/interfaces/hex'
import { SafeOwnerGroup } from '@ambire-common/libs/safe/ownerChanges'
import PlusIcon from '@common/assets/svg/PlusIcon'
import Alert from '@common/components/Alert'
import SafeOwnerGroupHeader from '@common/components/AccountKeysBottomSheet/SafeOwnerGroupHeader'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button from '@common/components/Button'
import HoverablePressable from '@common/components/HoverablePressable'
import { PanelTitle } from '@common/components/Panel/Panel'
import Text from '@common/components/Text'
import Toggle from '@common/components/Toggle'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import SafeApiDisabledAlert from '@common/modules/auth/components/SafeApiDisabledAlert'
import SafeApprovalsNeeded from '@common/modules/auth/components/SafeApprovalsNeeded'
import SafeCreateOwnerField from '@common/modules/auth/components/SafeCreateOwnerField'
import SafeCreateSectionLabel from '@common/modules/auth/components/SafeCreateSectionLabel'
import useSafeOwnerDetails from '@common/modules/auth/hooks/useSafeOwnerDetails'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import { SentSafeOwnerChange } from './helpers'
import SafeOwnerChangeProgress from './SafeOwnerChangeProgress'
import SafeOwnersEditNetworkRow from './SafeOwnersEditNetworkRow'
import SafeOwnersEditRow from './SafeOwnersEditRow'
import getStyles from './styles'
import useSafeOwnersEdit from './useSafeOwnersEdit'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { TFunction } from 'i18next'

type Props = {
  account: Account
  group: SafeOwnerGroup
  /** Goes back to the owners of the Safe */
  onClose: () => void
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.networks || []

const getWholeGroupDescription = ({
  t,
  isWholeGroup,
  selectedCount,
  count
}: {
  t: TFunction
  isWholeGroup: boolean
  selectedCount: number
  count: number
}) => {
  if (!isWholeGroup)
    return t('{{selectedCount}} of {{count}} networks selected', { selectedCount, count })
  if (count === 1) return t('1 network · 1 request')

  return t('{{count}} networks · {{count}} requests', { count })
}

const getUnfinishedChangeText = ({
  t,
  networkNames,
  canLeaveThemOut
}: {
  t: TFunction
  networkNames: string
  canLeaveThemOut: boolean
}) => {
  const text = t(
    'An owner change on {{networks}} is still waiting to be signed or confirmed. Finish or reject it first, as a new one made now would fail.',
    { networks: networkNames }
  )
  if (!canLeaveThemOut) return text

  return `${text} ${t('Or leave these networks out to change the others.')}`
}

const getReviewButtonText = (t: TFunction, requestsCount: number) => {
  if (!requestsCount) return t('Choose at least one network')
  if (requestsCount === 1) return t('Review 1 request')

  return t('Review {{count}} requests', { count: requestsCount })
}

/**
 * Edits the owners and the approvals needed of a Safe on the networks of one group, i.e. the
 * networks where the Safe has the same owners. Every change here happens onchain: the user
 * reviews and signs one request per network.
 */
const SafeOwnersEdit = ({ account, group, onClose }: Props) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const getOwnerDetails = useSafeOwnerDetails()
  const { state: networks } = useController('NetworksController', selectNetworks)
  // Once its requests are added, the change is followed on each network instead of edited
  const [sentChange, setSentChange] = useState<SentSafeOwnerChange | null>(null)
  const {
    control,
    setValue,
    trigger,
    ownerFields,
    removeOwnerField,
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
  } = useSafeOwnersEdit({ account, group, onRequestsAdded: setSentChange })

  const groupNetworks = useMemo(
    () =>
      group.chainIds.map((chainId) => ({
        chainId,
        name: networks.find((network) => network.chainId === chainId)?.name || chainId.toString()
      })),
    [group.chainIds, networks]
  )

  const handleWholeGroupToggle = useCallback(
    (isOn: boolean) => setIsWholeGroup(isOn),
    [setIsWholeGroup]
  )

  const wholeGroupDescription = getWholeGroupDescription({
    t,
    isWholeGroup,
    selectedCount: chainIdsToChange.length,
    count: group.chainIds.length
  })
  const reviewButtonText = getReviewButtonText(t, chainIdsToChange.length)
  const unfinishedChangeNetworkNames = useMemo(
    () =>
      groupNetworks
        .filter(({ chainId }) => unfinishedChangeChainIds.includes(chainId))
        .map(({ name }) => name)
        .join(', '),
    [groupNetworks, unfinishedChangeChainIds]
  )

  if (sentChange)
    return (
      <SafeOwnerChangeProgress
        account={account}
        previous={sentChange.previous}
        target={sentChange.target}
        changes={sentChange.changes}
        onClose={onClose}
      />
    )

  return (
    <View>
      <SheetHeaderRow style={spacings.mbSm}>
        <View style={[flexbox.directionRow, flexbox.alignCenter, common.fullWidth]}>
          {/* The account's name, as the main sheet's title, so it's clear whose owners change */}
          <PanelTitle title={account.preferences.label} style={text.center} />
        </View>
      </SheetHeaderRow>
      {/* The networks of the group this screen edits, as in the owners list */}
      <SafeOwnerGroupHeader
        group={group}
        rightContent={
          <Text fontSize={16} weight="semiBold">
            {t('Edit owners')}
          </Text>
        }
        style={spacings.mtSm}
      />

      {shouldShowSyncOffAlert && (
        <SafeApiDisabledAlert
          style={spacings.mtSm}
          text={t(
            "Other owners need to sign this too. With sync off, you can't send it to them or get their signatures back. Turn it on to continue."
          )}
        />
      )}

      {!!unfinishedChangeChainIds.length && (
        <Alert
          type="warning"
          isTypeLabelHidden
          style={spacings.mtSm}
          title={t("An owner change isn't finished yet")}
          titleWeight="semiBold"
          text={getUnfinishedChangeText({
            t,
            networkNames: unfinishedChangeNetworkNames,
            canLeaveThemOut: unfinishedChangeChainIds.length < group.chainIds.length
          })}
          testID="safe-owners-edit-unfinished-change"
        />
      )}

      <SafeCreateSectionLabel>
        {t('Owners · {{ownersCount}}', { ownersCount })}
      </SafeCreateSectionLabel>
      <View style={styles.card}>
        {group.owners.map((owner, index) => (
          <SafeOwnersEditRow
            key={owner}
            owner={getOwnerDetails(owner as Hex)}
            withTopDivider={!!index}
            isRemoved={isOwnerRemoved(owner)}
            canRemove={canRemoveOwner}
            onToggleRemoval={toggleOwnerRemoval}
          />
        ))}
        {ownerFields.map((field, index) => (
          <SafeCreateOwnerField
            key={field.id}
            control={control}
            setValue={setValue}
            trigger={trigger}
            index={index}
            onRemove={removeOwnerField}
            overwriteValidation={ownerFieldValidations[index] ?? null}
            hiddenAddresses={hiddenAddressesByField[index] ?? []}
          />
        ))}
        <HoverablePressable
          testID="safe-owners-edit-add-owner"
          onPress={addOwnerField}
          disabled={!canAddOwnerField}
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            spacings.pvSm,
            !canAddOwnerField && styles.disabled
          ]}
        >
          <View style={styles.addOwnerIcon}>
            <PlusIcon width={18} height={18} color={theme.primary} />
          </View>
          <Text fontSize={14} weight="semiBold" appearance="primaryAccent" style={spacings.mlSm}>
            {t('Add owner')}
          </Text>
        </HoverablePressable>
      </View>
      <Text fontSize={14} appearance="secondaryText" style={spacings.mtTy}>
        {t('Owners can be your own accounts, a hardware wallet, or someone you trust.')}
      </Text>

      <SafeCreateSectionLabel>{t('Approvals needed')}</SafeCreateSectionLabel>
      <SafeApprovalsNeeded
        ownersCount={ownersCount}
        requiredConfirmations={requiredConfirmations}
        canDecrease={canDecreaseRequiredConfirmations}
        canIncrease={canIncreaseRequiredConfirmations}
        onDecrease={handleDecreaseRequiredConfirmations}
        onIncrease={handleIncreaseRequiredConfirmations}
        previous={{ requiredConfirmations: group.threshold, ownersCount: group.owners.length }}
        testIDPrefix="safe-owners-edit"
      />

      {/* A group of one network has nothing to choose, its network is in the header */}
      {group.chainIds.length > 1 && (
        <>
          <SafeCreateSectionLabel>{t('Networks')}</SafeCreateSectionLabel>
          <View style={styles.card}>
            <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}>
              <View style={[flexbox.flex1, spacings.mrSm]}>
                <Text fontSize={14} weight="semiBold">
                  {t('Apply to whole group')}
                </Text>
                <Text fontSize={12} appearance="secondaryText">
                  {wholeGroupDescription}
                </Text>
              </View>
              <Toggle
                isOn={isWholeGroup}
                onToggle={handleWholeGroupToggle}
                testID="safe-owners-edit-whole-group"
              />
            </View>
            {!isWholeGroup &&
              groupNetworks.map(({ chainId, name }) => (
                <SafeOwnersEditNetworkRow
                  key={chainId.toString()}
                  chainId={chainId}
                  name={name}
                  isSelected={selectedChainIds.includes(chainId)}
                  onToggle={toggleNetwork}
                />
              ))}
          </View>
          {!isWholeGroup && leftOutNetworksCount > 0 && chainIdsToChange.length > 0 && (
            <Text fontSize={14} appearance="secondaryText" style={spacings.mtTy}>
              {t(
                'The networks you leave out keep their current owners and will show as a separate group.'
              )}
            </Text>
          )}
        </>
      )}

      {willLoseAllSigners && (
        <Alert
          type="warning"
          isTypeLabelHidden
          style={spacings.mtLg}
          title={t("You won't be able to use this Safe account here")}
          titleWeight="semiBold"
          text={t(
            "None of these owners can sign in this wallet. Once the change goes through, you won't be able to send anything from this Safe account here."
          )}
          testID="safe-owners-edit-no-signers"
        />
      )}
      {willNeedOtherOwners && (
        <Alert
          type="info"
          isTypeLabelHidden
          style={spacings.mtLg}
          text={t(
            "Once the change goes through, other owners will need to approve what you send from this Safe account, as you can't sign for enough owners here."
          )}
          testID="safe-owners-edit-needs-other-owners"
        />
      )}

      <Button
        text={reviewButtonText}
        onPress={handleReview}
        disabled={isReviewDisabled}
        style={spacings.mtLg}
        hasBottomSpacing={false}
        testID="safe-owners-edit-review"
      />
    </View>
  )
}

export default React.memo(SafeOwnersEdit)
