import React from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import Badge from '@common/components/Badge'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { THEME_TYPES, ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { BORDER_RADIUS_PRIMARY, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/**
 * The green accents of the new RPC card, kept quiet so the card still matches the neutral old card.
 * The light theme's success background is too bright there, so its header gets a faint green tint
 * that sits on top of the card's grey background instead.
 */
const getNewRpcColors = (theme: ThemeProps, themeType: ThemeType) => {
  const green = String(theme.success300)
  const badgeBackground = hexToRgba(green, 0.25)

  if (themeType === THEME_TYPES.DARK) {
    return {
      headerBackground: theme.successBackground,
      border: hexToRgba(green, 0.4),
      badgeBackground
    }
  }

  return {
    headerBackground: hexToRgba(green, 0.12),
    border: hexToRgba(green, 0.3),
    badgeBackground
  }
}

const RpcCard = ({
  title,
  url,
  isNew,
  children
}: {
  title: string
  url: string
  isNew?: boolean
  children: React.ReactNode
}) => {
  const { theme, themeType } = useTheme()
  const newRpcColors = getNewRpcColors(theme, themeType)
  const { t } = useTranslation()
  const { isTwoColumnLayout } = useCompactLayout()
  // In a single column the card fits its content and shrinks (scrolling the features) only
  // when there is not enough space, instead of stretching to the bottom of the screen
  const sizingStyle = isTwoColumnLayout ? flexbox.flex1 : { flexShrink: 1 }

  return (
    <View
      style={[
        !!children && sizingStyle,
        {
          borderRadius: BORDER_RADIUS_PRIMARY,
          // Both cards get a border, so they keep the same size side by side
          borderWidth: 1,
          borderColor: isNew ? newRpcColors.border : 'transparent',
          backgroundColor: theme.secondaryBackground,
          overflow: 'hidden'
        }
      ]}
    >
      <View
        style={[
          flexbox.directionRow,
          flexbox.justifySpaceBetween,
          spacings.phSm,
          spacings.pvTy,
          { backgroundColor: isNew ? newRpcColors.headerBackground : theme.tertiaryBackground }
        ]}
      >
        <View style={flexbox.flex1}>
          <Text
            fontSize={14}
            color={isNew ? theme.successText : theme.tertiaryText}
            weight="semiBold"
          >
            {title}
          </Text>
          <Text
            fontSize={14}
            weight="semiBold"
            color={theme.primaryText}
            // Wrap the full URL instead of truncating it, so the user sees exactly what they approve
            style={[
              spacings.mtTy,
              isWeb && {
                // @ts-expect-error web-only style for wrapping long URLs without spaces
                wordBreak: 'break-all'
              }
            ]}
          >
            {url}
          </Text>
        </View>
        {isNew && (
          <Badge
            type="success"
            text={t('New')}
            style={{ ...spacings.mlTy, backgroundColor: newRpcColors.badgeBackground }}
          />
        )}
      </View>
      {!!children && (
        <View
          style={[
            spacings.phSm,
            spacings.pvMd,
            sizingStyle,
            { backgroundColor: theme.secondaryBackground }
          ]}
        >
          {children}
        </View>
      )}
    </View>
  )
}

export default React.memo(RpcCard)
