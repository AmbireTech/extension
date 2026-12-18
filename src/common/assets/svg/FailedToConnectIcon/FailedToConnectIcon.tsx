import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import SlashedGlyph from '@common/assets/svg/SlashedGlyph/SlashedGlyph'
import useTheme from '@common/hooks/useTheme'

const FailedToConnectIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 40,
  height = 40,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.warningDecorative
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <SlashedGlyph color={iconColor} strokeWidth={strokeWidth}>
        <Path
          d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01"
          stroke={iconColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </SlashedGlyph>
    </Svg>
  )
}

export default React.memo(FailedToConnectIcon)
