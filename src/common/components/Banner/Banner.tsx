import React, { useMemo } from 'react'
import { StyleSheet, View, ViewStyle } from 'react-native'

import { BannerType } from '@ambire-common/interfaces/banner'
import CloseIcon from '@common/assets/svg/CloseIcon'
import ErrorIcon from '@common/assets/svg/ErrorIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import SuccessIcon from '@common/assets/svg/SuccessIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import { getHeaderIconStrokeWidth } from '@common/components/HeaderButton/constants'
import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import BannerButton from '@common/modules/dashboard/components/DashboardBanners/DashboardBanner/BannerButton'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

const ACCENT_TITLE_LINE_HEIGHT = 20
// The X of the round close button, scaled from the header's 13px in 40 to the banner's 30
const CLOSE_ICON_SIZE = 10

const ICON_MAP: {
  [key in BannerType]: React.FC<any>
} = {
  error: ErrorIcon,
  warning: WarningIcon,
  success: SuccessIcon,
  info: InfoIcon
}

export interface Props {
  title: string
  // rendered on a second row, right under the title
  subtitle?: React.ReactNode
  type: BannerType
  text?: string
  children?: React.ReactNode | React.ReactNode[]
  CustomIcon?: React.FC<any> | null
  style?: ViewStyle
  contentContainerStyle?: ViewStyle
  titleFontSize?: number
  singleRow?: boolean
  // renders the banner in the brand accent instead of the color of its `type`
  isAccent?: boolean
  buttonText?: string
  onPress?: () => void
  onCloseIconPress?: () => void
  dismissButtonText?: string
  onDismissButtonPress?: () => void
  testID?: string
}

const Banner = React.memo(
  ({
    type,
    title,
    subtitle,
    text,
    children,
    CustomIcon,
    titleFontSize,
    singleRow,
    isAccent,
    buttonText,
    style,
    onCloseIconPress,
    onDismissButtonPress,
    dismissButtonText,
    onPress,
    testID
  }: Props) => {
    const { t } = useTranslation()
    const { styles, theme } = useTheme(getStyles)
    const hasPrimaryAction = !!buttonText && !!onPress
    const hasDismissAction = !!dismissButtonText && !!onDismissButtonPress
    const hasActions = hasPrimaryAction || hasDismissAction
    const accentColor = isAccent ? theme.primaryAccent : undefined
    // The colour the banner's buttons take, so the close button matches them
    const bannerColor = accentColor || theme[`${type}Text`]
    const hasContentBelowTitle = !singleRow && (!!text || hasActions)

    const Icon = useMemo(() => {
      if (CustomIcon) return CustomIcon

      return ICON_MAP[type]
    }, [CustomIcon, type])

    return (
      <View
        testID={testID}
        style={[
          styles.container,
          flexbox.alignStart,
          isAccent
            ? {
                backgroundColor: theme.accentTint,
                borderWidth: 1,
                borderColor: theme.accentBorder
              }
            : { backgroundColor: theme[`${type}Background`] },
          style
        ]}
      >
        <View
          style={[
            flexbox.directionRow,
            flexbox.justifySpaceBetween,
            singleRow ? flexbox.alignCenter : undefined,
            // the title row needs a bottom margin only when something renders below it
            hasContentBelowTitle && (text ? spacings.mbTy : spacings.mbSm),
            {
              width: '100%'
            }
          ]}
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
            <Icon
              width={isMobile ? 22 : 24}
              height={isMobile ? 22 : 24}
              color={accentColor || theme[`${type}Text`]}
            />
            <View style={[flexbox.flex1, isAccent ? spacings.mlSm : spacings.mlMi]}>
              <Text
                fontSize={titleFontSize || (isMobile ? 14 : 16)}
                weight={isAccent ? 'semiBold' : 'medium'}
                numberOfLines={singleRow ? 1 : undefined}
                style={[
                  !singleRow && isMobile && { marginTop: 2 },
                  // `Text` resets the line height whenever it gets a custom font size
                  isAccent && { lineHeight: ACCENT_TITLE_LINE_HEIGHT }
                ]}
              >
                {title}
              </Text>
              {subtitle}
            </View>
          </View>
          {singleRow && hasDismissAction && (
            <BannerButton
              type="secondary"
              colorType="error"
              onPress={onDismissButtonPress}
              testID="banner-button-reject"
              style={spacings.mlTy}
            >
              {dismissButtonText}
            </BannerButton>
          )}
          {singleRow && hasPrimaryAction && (
            <BannerButton
              type="primary"
              colorType={type}
              accentColor={accentColor}
              onPress={onPress}
              testID={`dashboard-${type}-banner`}
              style={spacings.mlTy}
            >
              {buttonText}
            </BannerButton>
          )}
          {!!onCloseIconPress && (
            <HoverablePressable
              onPress={onCloseIconPress}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
              testID="banner-button-reject"
            >
              <View
                style={[
                  styles.closeButton,
                  // Clear of a button on the same row, so a tap meant for one doesn't hit the other
                  singleRow && hasActions ? spacings.mlSm : spacings.mlTy
                ]}
              >
                {/* A tint of the banner's own colour, as there is no lighter token for it */}
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    styles.closeButtonTint,
                    { backgroundColor: bannerColor }
                  ]}
                />
                <CloseIcon
                  width={CLOSE_ICON_SIZE}
                  height={CLOSE_ICON_SIZE}
                  strokeWidth={String(getHeaderIconStrokeWidth(14.121, CLOSE_ICON_SIZE))}
                  color={bannerColor}
                />
              </View>
            </HoverablePressable>
          )}
        </View>

        {hasContentBelowTitle && (
          <View style={[isWeb && flexbox.wrap, { width: '100%' }]}>
            {!!text && (
              <Text
                fontSize={isMobile ? 12 : 14}
                weight="regular"
                appearance="secondaryText"
                style={hasActions ? spacings.mbSm : undefined}
              >
                {text}
              </Text>
            )}
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                flexbox.justifyEnd,
                isWeb && flexbox.wrap,
                { width: '100%' }
              ]}
            >
              {hasDismissAction && (
                <BannerButton
                  type="secondary"
                  colorType="error"
                  onPress={onDismissButtonPress}
                  testID="banner-button-reject"
                  style={hasPrimaryAction && spacings.mrTy}
                >
                  {dismissButtonText}
                </BannerButton>
              )}
              {hasPrimaryAction && (
                <BannerButton
                  type="primary"
                  colorType={type}
                  accentColor={accentColor}
                  onPress={onPress}
                  testID={`dashboard-${type}-banner`}
                >
                  {buttonText}
                </BannerButton>
              )}
            </View>
          </View>
        )}
        {children}
      </View>
    )
  }
)

Banner.displayName = 'Banner'

export default Banner
