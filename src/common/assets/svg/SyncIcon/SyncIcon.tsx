import { FC, memo } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'
import type { ColorValue } from 'react-native'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  color?: ColorValue
}

const SyncIcon: FC<Props> = ({ width = 24, height = 24, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M4.5 12a7.5 7.5 0 0 1 13.5-4.5M18 3.5v4h-4M19.5 12a7.5 7.5 0 0 1-13.5 4.5M6 20.5v-4h4"
        stroke={color || theme.primaryText}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default memo(SyncIcon)
