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
import spacings, { ICON_TEXT_GAP, ROW_MIN_HEIGHT } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

const ICON_GAP_STYLE = { marginLeft: ICON_TEXT_GAP }

interface Props {
  title: string
  titleAccessory?: React.ReactNode
  description: string
  /** Overrides the default description size (12 on mobile or below the title, 14 on web) */
  descriptionFontSize?: number
  forceDescriptionOnMobile?: boolean
  /**
   * Puts the title accessory and the description on their own rows under the title, in one column
   * that stops before the control, so the text never runs under it. With a smaller title (14) and
   * description (12), as for the many options of the privacy setup
   */
  isDescriptionBelow?: boolean
  testID?: string
  readMoreLink?: string
  renderIcon?: React.ReactNode
  children?: React.ReactNode
  /**
   * The options that depend on this one, shown inside it, under its description and next to a
   * vertical line. Only with `isDescriptionBelow`
   */
  subOptions?: React.ReactNode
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
  isDescriptionBelow,
  readMoreLink,
  children,
  subOptions,
  renderIcon,
  style,
  onPress,
  testID,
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

  const isDescriptionShown = isWeb || !!forceDescriptionOnMobile
  const iconElement = isWeb && !!renderIcon && (
    <View style={{ minWidth: 24, ...flexbox.center }}>{renderIcon}</View>
  )
  const titleTextElement = (
    <Text fontSize={isDescriptionBelow ? 14 : 16} weight="medium">
      {title}
    </Text>
  )
  const descriptionElement = isDescriptionShown && (
    <Text
      appearance="secondaryText"
      fontSize={descriptionFontSize ?? (isMobile || isDescriptionBelow ? 12 : 14)}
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
      ref={targetRef}
      style={[
        isWeb && (isDescriptionBelow ? spacings.pvSm : spacings.pv),
        isMobile && !!forceDescriptionOnMobile && spacings.pvSm,
        // A row's height grows with its content, from the 52 of one line
        isMobile && !forceDescriptionOnMobile && [spacings.pvSm, { minHeight: ROW_MIN_HEIGHT }],
        spacings.ph,
        { borderRadius: BORDER_RADIUS_CARD },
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
      testID={testID}
      {...(onPress ? bindAnim : {})}
    >
      {isDescriptionBelow ? (
        // The accessory and the description start under the title, not under the icon
        <View style={[flexbox.directionRow, flexbox.alignStart]}>
          {iconElement}
          <View style={[!!iconElement && ICON_GAP_STYLE, flexbox.flex1]}>
            <View style={[flexbox.directionRow, flexbox.alignStart]}>
              <View style={[flexbox.flex1, spacings.prSm]}>
                {titleTextElement}
                {!!titleAccessory && (
                  <View style={[flexbox.directionRow, flexbox.alignSelfStart, spacings.mtTy]}>
                    {titleAccessory}
                  </View>
                )}
                {descriptionElement}
              </View>
              {children}
            </View>
            {!!subOptions && (
              <View style={[flexbox.directionRow, spacings.mtSm]}>
                <View
                  style={{ width: 2, borderRadius: 1, backgroundColor: theme.secondaryBorder }}
                />
                <View style={[flexbox.flex1, spacings.plSm]}>{subOptions}</View>
              </View>
            )}
          </View>
        </View>
      ) : (
        <>
          <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1, spacings.pr]}>
            {iconElement}
            <View style={[!!iconElement && ICON_GAP_STYLE, flexbox.flex1]}>
              <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap]}>
                {titleTextElement}
                {titleAccessory}
              </View>
              {descriptionElement}
            </View>
          </View>
          {children}
        </>
      )}
      {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
    </ParentElement>
  )
}

export default memo(ControlOption)
