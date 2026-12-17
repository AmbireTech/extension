import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, View, ViewStyle } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import GasTankIcon from '@common/assets/svg/GasTankIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Text from '@common/components/Text'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useHasGasTank from '@common/hooks/useHasGasTank'
import useTheme from '@common/hooks/useTheme'
import { storage } from '@common/services/storage'
import spacings from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import { getPillRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { getGasTankTokenDetails } from '@common/utils/getGasTankTokenDetails'
import { privateValue } from '@common/utils/ui'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const SAFE_GAS_TANK_BANNER_DISMISSED_STORAGE_KEY_PREFIX = 'safeGasTankDashboardBannerDismissed'

interface Props {
  onPress: () => void
  account: Account | null
}

const selectPortfolio = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.portfolio
const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const GasTankButton = ({ onPress, account }: Props) => {
  // Subscribed to here rather than handed down, so a chain finishing its portfolio
  // update re-renders this button alone and not the whole dashboard overview above it.
  const { state: portfolio } = useController('SelectedAccountController', selectPortfolio)
  const { t } = useTranslation()
  const { theme, themeType } = useTheme()
  const [isHovered, setIsHovered] = useState(false)
  const [isSafeGasTankBannerDismissed, setIsSafeGasTankBannerDismissed] = useState(true)
  const [isSafeGasTankBannerDismissalLoaded, setIsSafeGasTankBannerDismissalLoaded] =
    useState(false)
  const { canUseGasTank, requiresEip7702 } = useHasGasTank({ account })
  const { isPrivacyModeEnabled } = useController('WalletStateController').state
  const {
    state: { flags }
  } = useController('FeatureFlagsController')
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
  const safeGasTankBannerDismissedStorageKey = useMemo(() => {
    if (!isSafeAccount || !account?.addr) return null

    return `${SAFE_GAS_TANK_BANNER_DISMISSED_STORAGE_KEY_PREFIX}:${account.addr.toLowerCase()}`
  }, [account?.addr, isSafeAccount])

  const buttonState = useMemo(() => {
    if (!canUseGasTank) return 'generic'
    if (!isGasTankEnabled) return 'disabled'
    if (totalBalanceGasTankDetails.token === null) return 'error'
    if (totalBalanceGasTankDetails.balanceUSDFormatted) return 'balance'

    return 'generic'
  }, [
    canUseGasTank,
    isGasTankEnabled,
    totalBalanceGasTankDetails.balanceUSDFormatted,
    totalBalanceGasTankDetails.token
  ])

  useEffect(() => {
    let isMounted = true

    setIsSafeGasTankBannerDismissed(true)
    setIsSafeGasTankBannerDismissalLoaded(false)

    if (!safeGasTankBannerDismissedStorageKey) {
      setIsSafeGasTankBannerDismissalLoaded(true)

      return () => {
        isMounted = false
      }
    }

    storage
      .get(safeGasTankBannerDismissedStorageKey, false)
      .then((isDismissed) => {
        if (!isMounted) return

        setIsSafeGasTankBannerDismissed(!!isDismissed)
        setIsSafeGasTankBannerDismissalLoaded(true)
      })
      .catch((error) => {
        console.error('Failed to load safeGasTankDashboardBannerDismissed', error)
        captureException(error)

        if (isMounted) setIsSafeGasTankBannerDismissalLoaded(true)
      })

    return () => {
      isMounted = false
    }
  }, [safeGasTankBannerDismissedStorageKey])

  const shouldDisplaySafeGasTankBanner =
    isGasTankEnabled &&
    isSafeAccount &&
    hasGasTankBalance &&
    isSafeGasTankBannerDismissalLoaded &&
    !isSafeGasTankBannerDismissed

  // Purposely don't disable the button (but block the onPress action) in
  // case of a tooltip, because it should be clickable to show the tooltip.
  const doesHaveTooltip = buttonState === 'error'
  const handleOnPress = useCallback(() => {
    if (doesHaveTooltip) return

    if (shouldDisplaySafeGasTankBanner && safeGasTankBannerDismissedStorageKey) {
      setIsSafeGasTankBannerDismissed(true)
      storage.set(safeGasTankBannerDismissedStorageKey, true).catch((error) => {
        console.error('Failed to persist safeGasTankDashboardBannerDismissed', error)
        captureException(error)
      })
    }

    return onPress()
  }, [
    doesHaveTooltip,
    onPress,
    safeGasTankBannerDismissedStorageKey,
    shouldDisplaySafeGasTankBanner
  ])

  const text = useMemo(() => {
    if (shouldDisplaySafeGasTankBanner) {
      return t('Gas Tank')
    }

    if (buttonState === 'disabled') return t('Gas Tank disabled')
    if (['generic', 'error'].includes(buttonState)) return t('Gas Tank')

    return totalBalanceGasTankDetails.balanceUSD === 0
      ? '$0'
      : `${totalBalanceGasTankDetails.balanceUSDFormatted}`
  }, [
    buttonState,
    shouldDisplaySafeGasTankBanner,
    t,
    totalBalanceGasTankDetails.balanceUSD,
    totalBalanceGasTankDetails.balanceUSDFormatted
  ])

  const tooltipText = useMemo(() => {
    if (buttonState === 'error') return t("Couldn't load. Please try again later.")

    return ''
  }, [buttonState, t])

  const shouldDisplayOnGasTank = buttonState === 'balance' && !shouldDisplaySafeGasTankBanner
  const shouldDisplayValue = buttonState === 'balance'
  const shouldDisplayPrimaryText =
    shouldDisplayValue || shouldDisplaySafeGasTankBanner || buttonState === 'disabled'
  const isRegularHovered = isHovered && !shouldDisplaySafeGasTankBanner
  const isSafeGasTankBannerHovered = isHovered && shouldDisplaySafeGasTankBanner
  const primaryButtonTextColor = useMemo(() => {
    if (isRegularHovered) return theme.surfaceInverse
    if (isSafeGasTankBannerHovered) return theme.surfaceInverse

    return theme.neutral200
  }, [isRegularHovered, isSafeGasTankBannerHovered, theme.neutral200, theme.surfaceInverse])

  const secondaryButtonTextColor = useMemo(() => {
    if (isRegularHovered) return theme.surfaceInverse
    if (isSafeGasTankBannerHovered) return theme.surfaceInverse

    return hexToRgba(theme.neutral200, 0.72)
  }, [isRegularHovered, isSafeGasTankBannerHovered, theme.neutral200, theme.surfaceInverse])

  const handleHoverIn = useCallback(() => setIsHovered(true), [])
  const handleHoverOut = useCallback(() => setIsHovered(false), [])

  const buttonStyle = useMemo<ViewStyle>(
    () => ({
      ...flexbox.directionRow,
      ...flexbox.center,
      ...spacings.phSm,
      ...spacings.mrMi,
      ...(!!tooltipText && ({ cursor: 'default' } as unknown as ViewStyle)),
      borderColor: shouldDisplaySafeGasTankBanner
        ? theme.success200
        : isRegularHovered
          ? theme.onInverse
          : hexToRgba(theme.onInverse, 0.12),
      borderRadius: getPillRadius(26),
      borderWidth: 1,
      backgroundColor: shouldDisplaySafeGasTankBanner
        ? isSafeGasTankBannerHovered
          ? theme.success200
          : 'rgb(14 59 24)'
        : isRegularHovered
          ? theme.onInverse
          : theme.surfaceInverse,
      height: 26,
      shadowColor: shouldDisplaySafeGasTankBanner
        ? isSafeGasTankBannerHovered
          ? theme.success200
          : theme.success400
        : undefined,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: shouldDisplaySafeGasTankBanner ? 0.7 : 0,
      shadowRadius: shouldDisplaySafeGasTankBanner ? 18 : 0,
      elevation: shouldDisplaySafeGasTankBanner ? 12 : 0,
      ...(shouldDisplaySafeGasTankBanner
        ? {
            boxShadow: `0 0 8px 3px ${hexToRgba(
              isSafeGasTankBannerHovered ? theme.success200 : theme.success400,
              0.55
            )}`
          }
        : {})
    }),
    [
      isRegularHovered,
      isSafeGasTankBannerHovered,
      shouldDisplaySafeGasTankBanner,
      theme.onInverse,
      theme.success200,
      theme.success400,
      theme.surfaceInverse,
      tooltipText
    ]
  )

  if (!portfolio.isReadyToVisualize) {
    return <SkeletonLoader lowOpacity width={80} height={26} borderRadius={getPillRadius(26)} />
  }

  return (
    <Pressable
      onPress={handleOnPress}
      style={buttonStyle}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      testID={
        shouldDisplaySafeGasTankBanner
          ? 'dashboard-safe-gas-tank-banner'
          : buttonState === 'balance'
            ? 'dashboard-gas-tank-balance'
            : 'dashboard-gas-tank-button'
      }
    >
      {shouldDisplaySafeGasTankBanner && (
        <>
          <View
            style={{
              ...flexbox.center,
              ...spacings.phTy,
              backgroundColor: themeType === THEME_TYPES.DARK ? theme.success300 : theme.success200,
              borderRadius: getPillRadius(20),
              height: 20,
              marginLeft: -8
            }}
          >
            <Text
              color={isSafeGasTankBannerHovered ? theme.surfaceInverse : theme.success500}
              weight="number_bold"
              fontSize={13}
            >
              {t('NEW')}
            </Text>
          </View>
          <View
            style={{
              ...spacings.mhTy,
              backgroundColor: isSafeGasTankBannerHovered ? theme.surfaceInverse : theme.success400,
              height: 20,
              width: 1
            }}
          />
        </>
      )}
      <GasTankIcon
        width={18}
        height={18}
        color={primaryButtonTextColor}
        hasError={buttonState === 'error'}
      />
      <Text
        style={{
          ...spacings.mlMi,
          ...(isPrivacyModeEnabled ? { lineHeight: 14 } : {})
        }}
        dataSet={
          tooltipText
            ? createGlobalTooltipDataSet({
                id: 'gas-tank-pill-tooltip',
                content: tooltipText
              })
            : {}
        }
        color={shouldDisplayPrimaryText ? primaryButtonTextColor : secondaryButtonTextColor}
        weight="number_medium"
        fontSize={shouldDisplaySafeGasTankBanner ? 13 : 12}
      >
        {shouldDisplayValue ? privateValue(text, isPrivacyModeEnabled, 4) : text}
      </Text>
      {shouldDisplayOnGasTank && (
        <Text
          fontSize={shouldDisplaySafeGasTankBanner ? 13 : 12}
          color={secondaryButtonTextColor}
          style={spacings.mlMi}
        >
          {t('on Gas Tank')}
        </Text>
      )}
    </Pressable>
  )
}

export default React.memo(GasTankButton)
