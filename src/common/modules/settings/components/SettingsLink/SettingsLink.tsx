import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import ChevronLeftIcon from '@common/assets/svg/ChevronLeftIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { ROUTES } from '@common/modules/router/constants/common'
import { BUTTON_HEIGHT } from '@common/components/Button'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_INNER_CARD, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

const DEFAULT_ICON_SIZE = 24

interface Props {
  label: string
  path: string
  isActive: boolean
  Icon?: FC<SvgProps>
  iconSize?: number
  isExternal?: boolean
  onPress?: () => void | Promise<void>
  style?: ViewStyle
  isSidebarLink?: boolean
  testID?: string
}

const SettingsLink: FC<Props> = ({
  label,
  path,
  Icon,
  iconSize = DEFAULT_ICON_SIZE,
  isActive,
  isExternal,
  onPress,
  style,
  isSidebarLink,
  testID
}) => {
  const { navigate } = useNavigation()
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { addToast } = useToast()
  const [bindAnim, animStyle, isHovered] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: isSidebarLink ? hexToRgba(theme.secondaryBackground, 0) : theme.primaryBackground,
      to: isSidebarLink ? theme.primaryBackground : theme.secondaryBackground
    }
  })
  const isDisabled = !onPress && !Object.values(ROUTES).includes(path) && !isExternal

  return (
    <AnimatedPressable
      testID={testID}
      onPress={async () => {
        if (onPress) {
          await onPress()
          return
        }

        if (isExternal) {
          try {
            await openInTab({ url: path })
          } catch {
            addToast("Couldn't open link", { type: 'error' })
          }
          return
        }

        navigate(path)
      }}
      disabled={isDisabled}
      style={[
        flexbox.directionRow,
        flexbox.justifySpaceBetween,
        flexbox.alignCenter,
        spacings.phSm,
        { minHeight: BUTTON_HEIGHT },
        isSidebarLink ? spacings.prLg : {},
        isSidebarLink ? spacings.mbMi : flexbox.flex1,
        // A row highlight 8 in from the edges of the sidebar card
        {
          borderRadius: BORDER_RADIUS_INNER_CARD
        },
        style,
        animStyle,
        // The open page in the sidebar takes the selected tint, so it doesn't rely on the icon colour
        isActive && {
          backgroundColor: isSidebarLink ? theme.accentTint : theme.secondaryBackground
        },
        isDisabled ? { opacity: 0.6 } : {}
      ]}
      {...bindAnim}
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter]}>
        {Icon ? (
          <View
            style={{
              width: DEFAULT_ICON_SIZE,
              height: DEFAULT_ICON_SIZE,
              ...flexbox.center
            }}
          >
            <Icon
              width={iconSize}
              height={iconSize}
              color={isSidebarLink && isActive ? theme.primaryAccent : theme.iconPrimary}
            />
          </View>
        ) : null}
        <Text style={[Icon && spacings.mlSm, isMobile && { lineHeight: 24 }]} weight="medium">
          {t(label)}
        </Text>
      </View>
      {!isSidebarLink && (
        <View
          style={{
            width: 24,
            height: 24,
            ...flexbox.center
          }}
        >
          {isExternal && !isMobile ? (
            <OpenIcon
              width={24}
              height={24}
              color={isHovered || isActive ? theme.primaryText : theme.iconPrimary}
            />
          ) : (
            <ChevronLeftIcon
              style={{ transform: [{ rotate: '180deg' }] }}
              color={isHovered || isActive ? theme.primaryText : theme.iconPrimary}
            />
          )}
        </View>
      )}
    </AnimatedPressable>
  )
}

export default React.memo(SettingsLink)
