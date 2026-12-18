import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, KEY_PATH } from '@common/assets/svg/glyphs'
import SlashedGlyph from '@common/assets/svg/SlashedGlyph/SlashedGlyph'
import useTheme from '@common/hooks/useTheme'

const NoKeysIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width = 24, height = 24, color }) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none">
      <SlashedGlyph color={iconColor} strokeWidth={strokeWidth}>
        <Path
          d={KEY_PATH}
          stroke={iconColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </SlashedGlyph>
    </Svg>
  )
}

export default React.memo(NoKeysIcon)
