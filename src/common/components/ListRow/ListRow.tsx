import React, { ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'

import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import { useIsInsideBottomSheet } from '@common/components/BottomSheet/BottomSheetContext'
import Text from '@common/components/Text'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING, SPACING_SM } from '@common/styles/spacings'
import { DISABLED_OPACITY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** A one-line row's height, from the design. Two lines or a 40 avatar make it 64 on their own */
export const LIST_ROW_MIN_HEIGHT = 52
const ACCESSORY_ICON_SIZE = 18
const TITLE_STYLE = { lineHeight: 22 }
const SUBTITLE_STYLE = { lineHeight: 18 }
// The padding of the row is set on the row, so a tall icon grows it like the text does
const ROW_STYLE: ViewStyle = {
  ...flexbox.directionRow,
  ...flexbox.alignCenter,
  ...spacings.ph,
  ...spacings.pvSm,
  columnGap: SPACING_SM,
  minHeight: LIST_ROW_MIN_HEIGHT
}
const CONTENT_STYLE: ViewStyle = {
  ...flexbox.flex1,
  ...flexbox.directionRow,
  ...flexbox.alignCenter,
  alignSelf: 'stretch'
}
// From the text to the card's right edge, under the row's padding, like an inset iOS separator
const SEPARATOR_STYLE: ViewStyle = {
  position: 'absolute',
  left: 0,
  right: -SPACING,
  bottom: -SPACING_SM,
  height: 1
}

export interface ListRowProps {
  title: string
  /** A second line under the title */
  subtitle?: string | ReactNode
  /** A 24 icon, or an avatar */
  icon?: ReactNode
  /** What ends the row before the accessory: a value, a switch, a badge or a button */
  right?: ReactNode
  /**
   * `chevron` only on a row that opens another screen or sheet, `open` on one that opens a link
   * out of Ambire. A row that acts straight away has none
   */
  accessory?: 'chevron' | 'open'
  onPress?: () => void
  disabled?: boolean
  /** Set by `ListSection` on every row but the last, so rows don't set it themselves */
  hasSeparator?: boolean
  testID?: string
}

/** A row of a grouped list, in a `ListSection` */
const ListRow = ({
  title,
  subtitle,
  icon,
  right,
  accessory,
  onPress,
  disabled,
  hasSeparator,
  testID
}: ListRowProps) => {
  const { theme } = useTheme()
  const isInsideBottomSheet = useIsInsideBottomSheet()
  // The colour of the `ListSection` card it sits in
  const [bindHover, hoverStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: isInsideBottomSheet ? theme.secondaryBackground : theme.primaryBackground,
      to: theme.hoverBackground
    }
  })
  const AccessoryIcon = accessory === 'open' ? OpenIcon : ChevronRightIcon

  const content = (
    <>
      {icon}
      {/* Stretched to the row's height, so its separator sits on the row's bottom edge */}
      <View style={CONTENT_STYLE}>
        {hasSeparator && <View style={[SEPARATOR_STYLE, { backgroundColor: theme.separator }]} />}
        <View style={[flexbox.flex1, spacings.mrSm]}>
          <Text fontSize={16} style={TITLE_STYLE}>
            {title}
          </Text>
          {typeof subtitle === 'string' ? (
            <Text fontSize={14} appearance="secondaryText" style={SUBTITLE_STYLE}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          )}
        </View>
        {right}
        {!!accessory && (
          <AccessoryIcon
            width={ACCESSORY_ICON_SIZE}
            height={ACCESSORY_ICON_SIZE}
            color={theme.iconQuaternary}
          />
        )}
      </View>
    </>
  )

  if (!onPress) {
    return (
      <View style={ROW_STYLE} testID={testID}>
        {content}
      </View>
    )
  }

  return (
    <AnimatedPressable
      role="button"
      onPress={onPress}
      disabled={disabled}
      style={[ROW_STYLE, hoverStyle, disabled && { opacity: DISABLED_OPACITY }]}
      testID={testID}
      {...bindHover}
    >
      {content}
    </AnimatedPressable>
  )
}

export default React.memo(ListRow)
