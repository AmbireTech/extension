import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { COUNTERCLOCKWISE_ARROW_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import SlashedGlyph from '@common/assets/svg/SlashedGlyph/SlashedGlyph'
import useTheme from '@common/hooks/useTheme'

const PasswordRecoverySlashIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 64,
  height = 64,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconTertiary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <SlashedGlyph color={iconColor} strokeWidth={strokeWidth}>
        <Path
          d={`${COUNTERCLOCKWISE_ARROW_PATH}M8.5 12h.01M12 12h.01M15.5 12h.01`}
          stroke={iconColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </SlashedGlyph>
    </Svg>
  )
}

export default React.memo(PasswordRecoverySlashIcon)
