import React from 'react'
import { StyleSheet, View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const ICON_CIRCLE_SIZE = 40
/** The longer side of each row's drawing, and its line width, on screen */
const DRAWING_SIZE = 18
const STROKE_WIDTH = 1.5

/**
 * An icon of a row. The icons are drawn on canvases of different sizes, some with padding
 * around the drawing and some without, so the same size would draw them at different sizes
 * and line widths. Each is scaled by its drawing instead.
 */
export interface NotificationInfoRowIcon {
  Icon: React.FC<SvgProps>
  viewBox: { width: number; height: number }
  /** The longer side of the drawing inside the viewBox */
  drawingSize: number
}

const getIconProps = ({ viewBox, drawingSize }: NotificationInfoRowIcon) => {
  const scale = DRAWING_SIZE / drawingSize
  return {
    width: viewBox.width * scale,
    height: viewBox.height * scale,
    strokeWidth: STROKE_WIDTH / scale
  }
}

const styles = StyleSheet.create({
  iconCircle: {
    width: ICON_CIRCLE_SIZE,
    height: ICON_CIRCLE_SIZE,
    borderRadius: ICON_CIRCLE_SIZE / 2
  }
})

interface Props {
  icon: NotificationInfoRowIcon
  title: string
  description: string
}

/** A row of a notifications sheet: a grey round icon, a title and one short grey line */
const NotificationInfoRow = ({ icon, title, description }: Props) => {
  const { theme } = useTheme()

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbLg]}>
      <View
        style={[
          styles.iconCircle,
          flexbox.center,
          spacings.mrSm,
          { backgroundColor: theme.secondaryBackground }
        ]}
      >
        <icon.Icon {...getIconProps(icon)} color={theme.iconPrimary} />
      </View>
      <View style={flexbox.flex1}>
        <Text fontSize={16} weight="semiBold">
          {title}
        </Text>
        <Text fontSize={14} appearance="secondaryText" style={spacings.mtMi}>
          {description}
        </Text>
      </View>
    </View>
  )
}

export default React.memo(NotificationInfoRow)
