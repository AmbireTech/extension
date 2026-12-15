import React from 'react'
import { Pressable } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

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
    <Svg width={width} height={height} viewBox="0 0 16 16" fill="none" {...rest}>
      <Circle
        strokeWidth={getGlyphStrokeWidth(16)}
        strokeLinecap="round"
        strokeLinejoin="round"
        cx="8"
        cy="8"
        r="6"
        stroke={color || theme.iconPrimary}
      />
      <Path
        strokeWidth={getGlyphStrokeWidth(16)}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={color || theme.iconPrimary}
        stroke={color || theme.iconPrimary}
        d="M8.333 5a.333.333 0 1 1-.666 0 .333.333 0 0 1 .666 0Z"
      />
      <Path
        strokeWidth={getGlyphStrokeWidth(16)}
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        d="M8 11.333V6.667"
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
