import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { AMBIRE_FLAME_MIDDLE_PATH, AMBIRE_FLAME_SIDES_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const AmbireLogoMono: FC<SvgProps> = ({ width = 24, height = 24, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} {...rest} viewBox="0 0 24 24" fill="none">
      <Path fill={color || theme.primaryAccent200} d={AMBIRE_FLAME_SIDES_PATH} />
      <Path
        fill={color || theme.primaryAccent200}
        stroke={color || theme.primaryAccent200}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth=".5"
        d={AMBIRE_FLAME_MIDDLE_PATH}
      />
    </Svg>
  )
}

export default React.memo(AmbireLogoMono)
