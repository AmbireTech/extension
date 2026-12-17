import React, { FC, useCallback, useMemo } from 'react'
import { Animated, View } from 'react-native'

import { PositionsByProvider } from '@ambire-common/libs/defiPositions/types'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import ChevronDownIcon from '@common/assets/svg/ChevronDownIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useHover, { AnimatedPressable, useMultiHover } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import getStyles from '@common/modules/dashboard/components/DeFiPositions/DeFiProviderPosition/styles'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

import Badge from './Badge'
import ProtocolIcon from './ProtocolIcon'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

type Props = Omit<PositionsByProvider, 'type' | 'positionInUSD' | 'positions' | 'source'> & {
  toggleExpanded: () => void
  isExpanded: boolean
  formattedBalance?: string
  healthRate?: number | null
}

const HEALTH_RATE_LEVELS: {
  to: number
  color: 'success' | 'info' | 'error' | 'warning'
}[] = [
  {
    to: 1.2,
    color: 'error'
  },
  {
    to: 2.8,
    color: 'warning'
  },
  {
    to: 100,
    color: 'success'
  }
]

const selectDapps = (state: AllControllersMappingType['DappsController']) => state.dapps

const DeFiPositionHeader: FC<Props> = ({
  providerName,
  toggleExpanded,
  chainId,
  formattedBalance,
  isExpanded,
  healthRate,
  iconUrl,
  siteUrl
}) => {
  const { state: dapps } = useController('DappsController', selectDapps)
  const { styles, theme } = useTheme(getStyles)
  const { navigate } = useNavigation()
  const { isCompactLayout } = useCompactLayout()

  const [bindAnim, animStyle] = useMultiHover({
    values: [
      {
        property: 'backgroundColor',
        from: theme.secondaryBackground,
        to: theme.tertiaryBackground
      },
      {
        property: 'borderColor',
        from: hexToRgba(theme.primaryBorder, 0),
        to: theme.primaryBorder
      }
    ]
  })
  const [bindOpenIconAnim, openIconAnimStyle] = useHover({
    preset: 'opacityInverted'
  })

  const dappUrl = useMemo(() => {
    if (siteUrl) return siteUrl

    const providerNameWithoutVersion = providerName.split(' ')[0]?.toLowerCase() || ''
    const dapp = dapps.find((d) => d.name.toLowerCase().includes(providerNameWithoutVersion))

    return dapp?.url
  }, [dapps, providerName, siteUrl])

  const openDAppUrl = useCallback(async () => {
    if (!dappUrl) return

    // On mobile, open the dapp inside the in-app browser (DappWebView) and
    // signal the footer to render a back arrow instead of the home icon, so the
    // user returns to the previous screen instead of the apps catalog.
    if (isMobile) {
      navigate(ROUTES.dappWebView, { state: { url: dappUrl, showBackButton: true } })
      return
    }

    try {
      await openInTab({ url: dappUrl })
    } catch (e) {
      console.error(e)
    }
  }, [dappUrl, navigate])

  const healthRateBadgeType =
    HEALTH_RATE_LEVELS.find((level) => level.to >= (healthRate || 0))?.color || 'success'
  const healthRateBadgeText = healthRate
    ? `Health Rate: ${healthRate <= 10 ? formatDecimals(healthRate) : '>10'}`
    : ''
  const shouldStackHealthRateBadge = isMobile || (isWeb && isCompactLayout)

  return (
    <AnimatedPressable
      onPress={toggleExpanded}
      style={[
        styles.header,
        animStyle,
        !!isExpanded && styles.expandedHeader,
        isExpanded && {
          backgroundColor: theme.tertiaryBackground,
          borderColor: theme.primaryBorder
        }
      ]}
      {...bindAnim}
    >
      {/* Shrinks so a long provider name is truncated instead of pushing the value out */}
      <View style={[styles.providerData, flexbox.flex1, { minWidth: 0 }]}>
        <ProtocolIcon iconUrl={iconUrl} providerName={providerName} chainId={chainId} />
        <View style={[{ flexShrink: 1, minWidth: 0 }, shouldStackHealthRateBadge && flexbox.flex1]}>
          <View style={[flexbox.directionRow, flexbox.alignCenter, { minWidth: 0 }]}>
            <Text
              fontSize={isCompactLayout ? 14 : 16}
              weight="semiBold"
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[spacings.mrMi, { flexShrink: 1, minWidth: 0 }]}
            >
              {providerName}
            </Text>
            {dappUrl && (
              // A bare icon next to the name, as a circle around it looks out of place there.
              // 12 draws the redrawn icon as big as the old one at 14
              <AnimatedPressable
                onPress={openDAppUrl}
                style={openIconAnimStyle}
                {...bindOpenIconAnim}
              >
                <OpenIcon width={12} height={12} color={theme.secondaryText} />
              </AnimatedPressable>
            )}
          </View>
          {shouldStackHealthRateBadge && !!healthRate && (
            <Badge text={healthRateBadgeText} type={healthRateBadgeType} style={spacings.mtMi} />
          )}
        </View>
        {isWeb && !isCompactLayout && !!healthRate && (
          <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mlSm]}>
            <Badge text={healthRateBadgeText} type={healthRateBadgeType} />
          </View>
        )}
      </View>
      <View style={[styles.positionData, spacings.mlSm, { flexShrink: 0 }]}>
        <Text
          fontSize={isCompactLayout ? 14 : 16}
          weight="semiBold"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={spacings.mrSm}
        >
          {formattedBalance}
        </Text>
        <Animated.View style={{ transform: [{ rotate: isExpanded ? '180deg' : '0deg' }] }}>
          <ChevronDownIcon color={theme.secondaryText} />
        </Animated.View>
      </View>
    </AnimatedPressable>
  )
}

export default React.memo(DeFiPositionHeader)
