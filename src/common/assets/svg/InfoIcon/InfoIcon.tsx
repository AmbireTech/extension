import React from 'react'
import { Pressable } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { CIRCLE_PATH, getGlyphStrokeWidth, INFO_MARK_PATH } from '@common/assets/svg/glyphs'

import { isMobile } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import { LegendsSvgProps } from '@legends/types/svg'

import useShowTooltipAtPress from '@common/components/Tooltip/useShowTooltipAtPress'

const InfoIcon: React.FC<Omit<LegendsSvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const showTooltipAtPress = useShowTooltipAtPress()

  const tooltipData = React.useMemo(() => {
    if (rest['data-tooltip-id']) return { id: rest['data-tooltip-id'] }
    if (rest.dataSet && rest.dataSet.tooltip) {
      try {
        const data = JSON.parse(rest.dataSet.tooltip)
        return { id: data.id, content: data.content || data.children, title: data.title }
      } catch (e) {
        return null
      }
    }
    return null
  }, [rest])

  const icon = (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        d={`${CIRCLE_PATH}${INFO_MARK_PATH}`}
      />
    </Svg>
  )

  if (isMobile && tooltipData?.id) {
    return (
      <Pressable
        onPress={(event) =>
          showTooltipAtPress(event, tooltipData, { width: Number(width), height: Number(height) })
        }
      >
        {icon}
      </Pressable>
    )
  }

  return icon
}

export default React.memo(InfoIcon)
