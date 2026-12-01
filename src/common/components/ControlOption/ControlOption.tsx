import React, { FC, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

interface Props {
  title: string
  titleAccessory?: React.ReactNode
  description: string
  /** Overrides the default title size (16) */
  titleFontSize?: number
  /** Overrides the default description size (12 on mobile, 14 on web) */
  descriptionFontSize?: number
  forceDescriptionOnMobile?: boolean
  /**
   * Puts the title accessory and the description on their own rows under the icon, the title and
   * the control, so they take the full width instead of a narrow column next to them
   */
  isDescriptionBelow?: boolean
  readMoreLink?: string
  renderIcon?: React.ReactNode
  children?: React.ReactNode
  style?: ViewStyle
  onPress?: () => void
}

const ControlOption: FC<Props> = ({
  title,
  titleAccessory,
  description,
  titleFontSize = 16,
  descriptionFontSize,
  forceDescriptionOnMobile,
  isDescriptionBelow,
  readMoreLink,
  children,
  renderIcon,
  style,
  onPress
}) => {
  const { theme } = useTheme()
  const { addToast } = useToast()
  const { t } = useTranslation()
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: { from: theme.secondaryBackground, to: theme.tertiaryBackground },
    duration: 200
  })

  const ParentElement = onPress ? AnimatedPressable : View

  const openReadMoreLink = () => {
    openInTab({
      url: readMoreLink!
    }).catch(() => addToast(t('Failed to open link')))
  }

  const isDescriptionShown = isWeb || !!forceDescriptionOnMobile
  const iconElement = isWeb && !!renderIcon && (
    <View style={{ width: 24, ...flexbox.center }}>{renderIcon}</View>
  )
  const titleTextElement = (
    <Text fontSize={titleFontSize} weight="medium">
      {title}
    </Text>
  )
  const descriptionElement = isDescriptionShown && (
    <Text
      appearance="secondaryText"
      fontSize={descriptionFontSize ?? (isMobile ? 12 : 14)}
      style={(isMobile || isDescriptionBelow) && spacings.ptMi}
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
  )

  return (
    <ParentElement
      style={[
        isWeb && (isDescriptionBelow ? spacings.pvSm : spacings.pv),
        isMobile && !!forceDescriptionOnMobile && spacings.pvSm,
        isMobile && !forceDescriptionOnMobile && { height: 66 },
        spacings.ph,
        common.borderRadiusPrimary,
        !isDescriptionBelow && [
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.justifySpaceBetween
        ],
        {
          backgroundColor: theme.secondaryBackground
        },
        onPress ? animStyle : {},
        style
      ]}
      onPress={onPress}
      {...(onPress ? bindAnim : {})}
    >
      {isDescriptionBelow ? (
        <>
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            {iconElement}
            <View style={[!!iconElement && spacings.mlTy, flexbox.flex1, spacings.prTy]}>
              {titleTextElement}
            </View>
            {children}
          </View>
          {!!titleAccessory && (
            <View style={[flexbox.directionRow, flexbox.alignSelfStart, spacings.mtTy]}>
              {titleAccessory}
            </View>
          )}
          {descriptionElement}
        </>
      ) : (
        <>
          <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1, spacings.pr]}>
            {iconElement}
            <View style={[!!iconElement && spacings.ml, flexbox.flex1]}>
              <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap]}>
                {titleTextElement}
                {!!titleAccessory && <View style={spacings.mlTy}>{titleAccessory}</View>}
              </View>
              {descriptionElement}
            </View>
          </View>
          {children}
        </>
      )}
    </ParentElement>
  )
}

export default memo(ControlOption)
