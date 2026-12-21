import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'

import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import GasTankIcon from '@common/assets/svg/GasTankIcon'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Text from '@common/components/Text'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useHasGasTank from '@common/hooks/useHasGasTank'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { storage } from '@common/services/storage'
import spacings, { ROW_TWO_LINES_MIN_HEIGHT } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { getGasTankTokenDetails } from '@common/utils/getGasTankTokenDetails'
import { privateValue } from '@common/utils/ui'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const SAFE_GAS_TANK_BANNER_DISMISSED_STORAGE_KEY_PREFIX = 'safeGasTankDashboardBannerDismissed'
const ICON_TILE_SIZE = 40
const ICON_SIZE = 20
const CHEVRON_SIZE = 18
const PILL_HEIGHT = 20

interface Props {
  onPress: () => void
}

const selectPortfolio = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.portfolio
const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account
const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks
const selectIsPrivacyModeEnabled = (state: AllControllersMappingType['WalletStateController']) =>
  state.isPrivacyModeEnabled
const selectFlags = (state: AllControllersMappingType['FeatureFlagsController']) => state.flags

const GasTankRow = ({ onPress }: Props) => {
  // Subscribed to here rather than handed down, so a chain finishing its portfolio
  // update re-renders this row alone and not the whole token list around it.
  const { state: portfolio } = useController('SelectedAccountController', selectPortfolio)
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { t } = useTranslation()
  const { theme } = useTheme()
  const [bindHover, hoverStyle] = useHover({ preset: 'opacityInverted' })
  // Kept with the key it was read for, so a switch to another Safe never shows the last one's
  const [newBadgeDismissal, setNewBadgeDismissal] = useState<{
    storageKey: string
    isDismissed: boolean
  } | null>(null)
  const { canUseGasTank, requiresEip7702 } = useHasGasTank({ account })
  const { state: isPrivacyModeEnabled } = useController(
    'WalletStateController',
    selectIsPrivacyModeEnabled
  )
  const { state: flags } = useController('FeatureFlagsController', selectFlags)
  const isErc4337Enabled = flags.erc4337
  const isEip7702Enabled = flags.eip7702
  const isGasTankEnabled =
    isErc4337Enabled && flags.gasTank && (!requiresEip7702 || isEip7702Enabled)

  const { state: networks } = useController('NetworksController', selectNetworks)

  const totalBalanceGasTankDetails = useMemo(
    () => getGasTankTokenDetails(portfolio, account, networks),
    [account, networks, portfolio]
  )

  const isSafeAccount = !!account?.safeCreation
  const hasGasTankBalance = !!totalBalanceGasTankDetails.balanceUSDFormatted
  const accountAddr = account?.addr
  const safeGasTankBannerDismissedStorageKey =
    isSafeAccount && accountAddr
      ? `${SAFE_GAS_TANK_BANNER_DISMISSED_STORAGE_KEY_PREFIX}:${accountAddr.toLowerCase()}`
      : null

  const gasTankState = portfolio?.portfolioState?.gasTank
  // Right after an account switch there is no result yet, which isn't an error: it's loading
  const isGasTankLoading =
    !portfolio.isReadyToVisualize ||
    !gasTankState ||
    (gasTankState.isLoading && !gasTankState.result)

  const rowState = useMemo(() => {
    if (!canUseGasTank) return 'generic'
    if (!isGasTankEnabled) return 'disabled'
    if (isGasTankLoading) return 'loading'
    if (totalBalanceGasTankDetails.token === null) return 'error'
    if (totalBalanceGasTankDetails.balanceUSDFormatted) return 'balance'

    return 'generic'
  }, [
    canUseGasTank,
    isGasTankEnabled,
    isGasTankLoading,
    totalBalanceGasTankDetails.balanceUSDFormatted,
    totalBalanceGasTankDetails.token
  ])

  useEffect(() => {
    if (!safeGasTankBannerDismissedStorageKey) return

    const storageKey = safeGasTankBannerDismissedStorageKey
    let isMounted = true

    storage
      .get(storageKey, false)
      .then((isDismissed) => {
        if (isMounted) setNewBadgeDismissal({ storageKey, isDismissed: !!isDismissed })
      })
      .catch((error) => {
        console.error('Failed to load safeGasTankDashboardBannerDismissed', error)
        captureException(error)

        // Unknown, so the badge stays hidden rather than showing again after it was opened
        if (isMounted) setNewBadgeDismissal({ storageKey, isDismissed: true })
      })

    return () => {
      isMounted = false
    }
  }, [safeGasTankBannerDismissedStorageKey])

  // A Safe account with a Gas Tank balance gets a "New" badge until the row is opened once
  const shouldDisplayNewBadge =
    isGasTankEnabled &&
    isSafeAccount &&
    hasGasTankBalance &&
    !!safeGasTankBannerDismissedStorageKey &&
    newBadgeDismissal?.storageKey === safeGasTankBannerDismissedStorageKey &&
    !newBadgeDismissal.isDismissed

  // The balance couldn't load, so there is nothing to open: the subtitle says so instead
  const isPressable = rowState !== 'error'
  const handleOnPress = useCallback(() => {
    if (shouldDisplayNewBadge && safeGasTankBannerDismissedStorageKey) {
      setNewBadgeDismissal({ storageKey: safeGasTankBannerDismissedStorageKey, isDismissed: true })
      storage.set(safeGasTankBannerDismissedStorageKey, true).catch((error) => {
        console.error('Failed to persist safeGasTankDashboardBannerDismissed', error)
        captureException(error)
      })
    }

    onPress()
  }, [onPress, safeGasTankBannerDismissedStorageKey, shouldDisplayNewBadge])

  const subtitle = useMemo(() => {
    if (rowState === 'error') return t("Couldn't load. Try again later.")
    if (rowState === 'disabled') return t('Turned off for now')

    return t('Pays fees on every network')
  }, [rowState, t])

  const balance =
    totalBalanceGasTankDetails.balanceUSD === 0
      ? '$0'
      : `${totalBalanceGasTankDetails.balanceUSDFormatted}`

  const renderValue = () => {
    if (!portfolio.isReadyToVisualize || rowState === 'loading') {
      return (
        <SkeletonLoader
          lowOpacity
          width={48}
          height={PILL_HEIGHT}
          borderRadius={getPillRadius(PILL_HEIGHT)}
        />
      )
    }
    if (rowState !== 'balance') return null

    return (
      <View
        style={{
          ...flexbox.center,
          ...spacings.phTy,
          height: PILL_HEIGHT,
          borderRadius: getPillRadius(PILL_HEIGHT),
          backgroundColor: theme.primaryBackground
        }}
        testID="dashboard-gas-tank-balance"
      >
        <Text fontSize={12} weight="number_bold" color={theme.primaryAccent}>
          {privateValue(balance, isPrivacyModeEnabled, 4)}
        </Text>
      </View>
    )
  }

  return (
    <AnimatedPressable
      onPress={isPressable ? handleOnPress : undefined}
      disabled={!isPressable}
      style={[
        {
          ...flexbox.directionRow,
          ...flexbox.alignCenter,
          ...spacings.phSm,
          minHeight: ROW_TWO_LINES_MIN_HEIGHT,
          borderRadius: getPillRadius(ROW_TWO_LINES_MIN_HEIGHT),
          backgroundColor: theme.rowCardBackground
        },
        isPressable && hoverStyle
      ]}
      {...bindHover}
      testID={
        shouldDisplayNewBadge ? 'dashboard-safe-gas-tank-banner' : 'dashboard-gas-tank-button'
      }
    >
      <View
        style={{
          ...flexbox.center,
          ...spacings.mrSm,
          width: ICON_TILE_SIZE,
          height: ICON_TILE_SIZE,
          borderRadius: ICON_TILE_SIZE / 2,
          backgroundColor: theme.accentTint
        }}
      >
        <GasTankIcon
          width={ICON_SIZE}
          height={ICON_SIZE}
          color={theme.primaryAccent}
          hasError={rowState === 'error'}
        />
      </View>
      <View style={flexbox.flex1}>
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          <Text fontSize={16} weight="medium" style={[{ lineHeight: 22 }, spacings.mrTy]}>
            {t('Gas Tank')}
          </Text>
          {renderValue()}
          {shouldDisplayNewBadge && (
            <View
              style={{
                ...flexbox.center,
                ...spacings.phTy,
                ...spacings.mlTy,
                height: PILL_HEIGHT,
                borderRadius: getPillRadius(PILL_HEIGHT),
                backgroundColor: theme.successBackground
              }}
            >
              <Text fontSize={12} weight="semiBold" color={theme.successText}>
                {t('New')}
              </Text>
            </View>
          )}
        </View>
        <Text
          fontSize={14}
          appearance={rowState === 'error' ? 'errorText' : 'secondaryText'}
          numberOfLines={1}
          style={{ lineHeight: 18 }}
        >
          {subtitle}
        </Text>
      </View>
      {isPressable && (
        <ChevronRightIcon
          width={CHEVRON_SIZE}
          height={CHEVRON_SIZE}
          color={theme.primaryAccent}
          style={spacings.mlTy}
        />
      )}
    </AnimatedPressable>
  )
}

export default React.memo(GasTankRow)
