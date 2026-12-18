import React, { useMemo } from 'react'
import { View } from 'react-native'

import { Hex } from 'viem'

import { Account } from '@ambire-common/interfaces/account'
import { SafeOwnerSetup } from '@ambire-common/libs/safe/ownerChanges'
import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import Badge from '@common/components/Badge'
import { BadgeType } from '@common/components/Badge/types'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button from '@common/components/Button'
import NetworkIcon from '@common/components/NetworkIcon'
import { PanelTitle } from '@common/components/Panel/Panel'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import SafeCreateOwnerRow from '@common/modules/auth/components/SafeCreateOwnerRow'
import useSafeOwnerDetails from '@common/modules/auth/hooks/useSafeOwnerDetails'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import { getSafeOwnerDiff, SafeOwnerChange } from './helpers'
import getStyles from './styles'
import useSafeOwnerChangeProgress, { SafeOwnerChangeStatus } from './useSafeOwnerChangeProgress'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { TFunction } from 'i18next'

type Props = {
  account: Account
  /** The owners and approvals needed of the edited group, before the change */
  previous: SafeOwnerSetup
  /** The owners and approvals needed the Safe gets on each network */
  target: SafeOwnerSetup
  /** The change on each network, whose requests were just added */
  changes: SafeOwnerChange[]
  /** Goes back to the owners of the Safe */
  onClose: () => void
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.networks || []

const STATUS_BADGE_TYPES: Record<SafeOwnerChangeStatus, BadgeType> = {
  preparing: 'default',
  needsSigning: 'warning',
  waitingOtherOwners: 'info',
  sending: 'info',
  confirmed: 'success',
  rejected: 'error',
  failed: 'error'
}

const getStatusText = (t: TFunction, status: SafeOwnerChangeStatus) => {
  const statusTexts: Record<SafeOwnerChangeStatus, string> = {
    preparing: t('Preparing…'),
    needsSigning: t('Needs signing'),
    waitingOtherOwners: t('Waiting for other owners'),
    sending: t('Sending…'),
    confirmed: t('Confirmed'),
    rejected: t('Rejected'),
    failed: t("Didn't go through")
  }
  return statusTexts[status]
}

const getApprovalsNeededText = (t: TFunction, { owners, threshold }: SafeOwnerSetup) =>
  t('{{threshold}} of {{count}}', { threshold, count: owners.length })

const getRetryButtonText = (t: TFunction, retriableCount: number) => {
  if (retriableCount === 1) return t('Try 1 network again')

  return t('Try {{count}} networks again', { count: retriableCount })
}

/**
 * Follows the owner change of a Safe on each network after its requests were added, one per
 * network. The user signs them in the requests window as usual: this screen tells what's done,
 * opens the next request to sign, and tries again the networks that were rejected or failed.
 */
const SafeOwnerChangeProgress = ({ account, previous, target, changes, onClose }: Props) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const getOwnerDetails = useSafeOwnerDetails()
  const { state: networks } = useController('NetworksController', selectNetworks)
  const {
    networks: networkProgress,
    confirmedCount,
    retriableCount,
    nextToSign,
    openNextRequest,
    retry
  } = useSafeOwnerChangeProgress({ account, target, changes })

  const getNetworkName = useMemo(() => {
    const namesByChainId = new Map(networks.map((network) => [network.chainId, network.name]))
    return (chainId: bigint) => namesByChainId.get(chainId) || chainId.toString()
  }, [networks])

  // What the change does, so it's clear it's not in effect yet: only the parts it touches
  const { addedOwners, removedOwners } = useMemo(
    () => getSafeOwnerDiff(previous, target),
    [previous, target]
  )
  const isThresholdChanged = previous.threshold !== target.threshold
  const changedOwners = useMemo(
    () => [
      ...addedOwners.map((address) => ({ address, isAdded: true })),
      ...removedOwners.map((address) => ({ address, isAdded: false }))
    ],
    [addedOwners, removedOwners]
  )
  const addedBadge = useMemo(() => ({ type: 'success' as const, text: t('Added') }), [t])
  const removedBadge = useMemo(() => ({ type: 'error' as const, text: t('Removed') }), [t])

  const progressFillStyle = useMemo(
    () => [
      styles.progressFill,
      {
        width: `${networkProgress.length ? (confirmedCount / networkProgress.length) * 100 : 0}%`
      } as const
    ],
    [styles.progressFill, confirmedCount, networkProgress.length]
  )

  // One action at a time: signing what waits for the user first, then trying again what
  // didn't go through. With nothing left to do, it goes back to the owners
  const renderMainButton = () => {
    if (nextToSign)
      return (
        <Button
          text={t('Sign next · {{network}}', { network: getNetworkName(nextToSign.chainId) })}
          onPress={openNextRequest}
          style={spacings.mtLg}
          hasBottomSpacing={false}
          testID="safe-owner-change-progress-sign-next"
        />
      )
    if (retriableCount)
      return (
        <Button
          text={getRetryButtonText(t, retriableCount)}
          onPress={retry}
          style={spacings.mtLg}
          hasBottomSpacing={false}
          testID="safe-owner-change-progress-retry"
        />
      )

    return (
      <Button
        text={t('Back to owners')}
        type="secondary"
        onPress={onClose}
        style={spacings.mtLg}
        hasBottomSpacing={false}
        testID="safe-owner-change-progress-back"
      />
    )
  }

  return (
    <View>
      <SheetHeaderRow style={spacings.mbSm}>
        <View style={[flexbox.directionRow, flexbox.alignCenter, common.fullWidth]}>
          <PanelTitle title={account.preferences.label} style={text.center} />
        </View>
      </SheetHeaderRow>
      <Text fontSize={16} weight="semiBold" style={spacings.mtSm}>
        {t('Owner changes')}
      </Text>

      {(!!changedOwners.length || isThresholdChanged) && (
        <View style={[styles.card, spacings.mtSm]}>
          {changedOwners.map(({ address, isAdded }, index) => (
            <SafeCreateOwnerRow
              key={address}
              owner={getOwnerDetails(address as Hex)}
              badge={isAdded ? addedBadge : removedBadge}
              withDivider={index < changedOwners.length - 1 || isThresholdChanged}
              testID={`safe-owner-change-progress-owner-${address}`}
            />
          ))}
          {isThresholdChanged && (
            <View
              style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}
              testID="safe-owner-change-progress-approvals"
            >
              <Text fontSize={14} weight="medium" style={flexbox.flex1}>
                {t('Approvals needed')}
              </Text>
              <Text fontSize={14} appearance="secondaryText">
                {getApprovalsNeededText(t, previous)}
              </Text>
              <ChevronRightIcon
                width={6}
                height={11}
                color={theme.secondaryText}
                style={spacings.mhTy}
              />
              <Text fontSize={14} weight="semiBold">
                {getApprovalsNeededText(t, target)}
              </Text>
            </View>
          )}
        </View>
      )}

      <Text fontSize={14} style={spacings.mtLg}>
        {t('{{confirmedCount}} of {{count}} done', {
          confirmedCount,
          count: networkProgress.length
        })}
      </Text>
      <View style={[styles.progressTrack, spacings.mtTy, spacings.mbSm]}>
        <View style={progressFillStyle} />
      </View>

      <View style={styles.card}>
        {networkProgress.map(({ chainId, status }, index) => (
          <View key={chainId.toString()}>
            {!!index && <View style={styles.divider} />}
            <View
              style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}
              testID={`safe-owner-change-progress-${chainId}`}
            >
              <NetworkIcon id={chainId.toString()} size={20} withTooltip={false} />
              <Text fontSize={14} style={[spacings.mlTy, flexbox.flex1]} numberOfLines={1}>
                {getNetworkName(chainId)}
              </Text>
              <Badge type={STATUS_BADGE_TYPES[status]} text={getStatusText(t, status)} />
            </View>
          </View>
        ))}
      </View>
      {!!retriableCount && (
        <Text fontSize={14} appearance="secondaryText" style={spacings.mtTy}>
          {t(
            "The networks that were rejected or didn't go through keep their current owners. You can try them again."
          )}
        </Text>
      )}

      {renderMainButton()}
    </View>
  )
}

export default React.memo(SafeOwnerChangeProgress)
