import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { EYE_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import SlashedGlyph from '@common/assets/svg/SlashedGlyph/SlashedGlyph'
import useTheme from '@common/hooks/useTheme'

/** The open eye of `EyeIcon`, crossed out with a slash that has a gap cut around it */
const EyeSlashIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <SlashedGlyph color={iconColor} strokeWidth={strokeWidth}>
        <Path
          d={EYE_PATH}
          stroke={iconColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </SlashedGlyph>
    </Svg>
  )
}

export default React.memo(EyeSlashIcon)
