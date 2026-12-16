import React, { useId } from 'react'
import Svg, { Mask, Path, Rect, SvgProps } from 'react-native-svg'

import { EYE_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const SLASH_PATH = 'M4 4l16 16'

/** The open eye of `EyeIcon`, crossed out with a slash that has a gap cut around it */
const EyeSlashIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const maskId = useId().replaceAll(':', '')
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <Rect width="24" height="24" fill="white" />
        {/* One line of gap on each side of the slash */}
        <Path d={SLASH_PATH} stroke="black" strokeWidth={strokeWidth * 3} strokeLinecap="round" />
      </Mask>
      <Path
        d={EYE_PATH}
        stroke={iconColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        mask={`url(#${maskId})`}
      />
      <Path d={SLASH_PATH} stroke={iconColor} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  )
}

export default React.memo(EyeSlashIcon)
