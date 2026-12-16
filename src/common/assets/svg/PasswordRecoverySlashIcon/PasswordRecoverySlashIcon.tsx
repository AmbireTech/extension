import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { COUNTERCLOCKWISE_ARROW_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const PasswordRecoverySlashIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 64,
  height = 64,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={`${COUNTERCLOCKWISE_ARROW_PATH}M8.5 12h.01M12 12h.01M15.5 12h.01M5 5l14 14`}
        stroke={color || theme.iconTertiary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(PasswordRecoverySlashIcon)
