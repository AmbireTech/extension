import React, { FC, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { SettingsItemId } from '@common/modules/settings/constants/settingsItems'
import SettingsSearchHighlight from '@common/modules/settings/components/SettingsSearchHighlight'
import useSettingsSearchTarget from '@common/modules/settings/hooks/useSettingsSearchTarget'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

interface Props {
  title: string
  titleAccessory?: React.ReactNode
  description: string
  /** Overrides the default description size (12 on mobile, 14 on web) */
  descriptionFontSize?: number
  forceDescriptionOnMobile?: boolean
  readMoreLink?: string
  renderIcon?: React.ReactNode
  children?: React.ReactNode
  style?: ViewStyle
  onPress?: () => void
  /** The registry row this is, so a settings search result can scroll to it and highlight it */
  settingsItemId?: SettingsItemId
}

const ControlOption: FC<Props> = ({
  title,
  titleAccessory,
  description,
  descriptionFontSize,
  forceDescriptionOnMobile,
  readMoreLink,
  children,
  renderIcon,
  style,
  onPress,
  settingsItemId
}) => {
  const { theme } = useTheme()
  const { addToast } = useToast()
  const { t } = useTranslation()
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: { from: theme.secondaryBackground, to: theme.tertiaryBackground },
    duration: 200
  })
  const { targetRef, isHighlighted, endHighlight } = useSettingsSearchTarget(settingsItemId)

  const ParentElement = onPress ? AnimatedPressable : View

  const openReadMoreLink = () => {
    openInTab({
      url: readMoreLink!
    }).catch(() => addToast(t('Failed to open link')))
  }

  return (
    <ParentElement
      ref={targetRef}
      style={[
        isWeb && spacings.pv,
        isMobile && !!forceDescriptionOnMobile && spacings.pvSm,
        isMobile && !forceDescriptionOnMobile && { height: 66 },
        spacings.ph,
        common.borderRadiusPrimary,
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifySpaceBetween,
        {
          backgroundColor: theme.secondaryBackground
        },
        onPress ? animStyle : {},
        style
      ]}
      onPress={onPress}
      {...(onPress ? bindAnim : {})}
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1, spacings.pr]}>
        {isWeb && !!renderIcon && (
          <View style={{ width: 24, ...flexbox.center }}>{renderIcon}</View>
        )}
        <View style={[isWeb && !!renderIcon && spacings.ml, flexbox.flex1]}>
          <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap]}>
            <Text fontSize={16} weight="medium">
              {title}
            </Text>
            {titleAccessory}
          </View>
          {(isWeb || !!forceDescriptionOnMobile) && (
            <Text
              appearance="secondaryText"
              fontSize={descriptionFontSize ?? (isMobile ? 12 : 14)}
              style={isMobile && spacings.ptMi}
            >
              {description}
              {!!readMoreLink && ' '}
              {!!readMoreLink && (
                <Text
                  fontSize={isMobile ? 12 : 14}
                  color={theme.linkText}
                  style={{ textDecorationLine: 'underline' }}
                  onPress={openReadMoreLink}
                >
                  {t('Read more')}
                </Text>
              )}
            </Text>
          )}
        </View>
      </View>
      {children}
      {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
    </ParentElement>
  )
}

export default memo(ControlOption)
