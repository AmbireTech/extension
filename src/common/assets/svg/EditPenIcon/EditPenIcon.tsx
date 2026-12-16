import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const EditPenIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="M15.88 3.66c.3-.05.6-.05.9 0 .47.09.84.32 1.14.57.29.23.6.55.95.9.35.34.67.66.9.95.25.3.48.67.57 1.13.05.3.05.6 0 .9a2.5 2.5 0 0 1-.57 1.14c-.23.29-.55.6-.9.95l-8.35 8.36c-.24.24-.49.5-.81.69-.33.18-.69.26-1.01.34l-2.84.7c-.22.06-.5.14-.75.16-.25.03-.76.03-1.18-.38a1.42 1.42 0 0 1-.38-1.18c.02-.24.1-.53.15-.75l.71-2.84c.08-.32.16-.68.35-1 .18-.33.45-.58.68-.82l8.36-8.35c.34-.35.66-.67.95-.9.3-.25.67-.48 1.13-.57Z"
      />
      <Path
        fill={color || theme.iconPrimary}
        d="m13.36 5.88 3.57-2.37 3.56 3.56-2.37 3.57-4.76-4.76Z"
      />
    </Svg>
  )
}

export default React.memo(EditPenIcon)
