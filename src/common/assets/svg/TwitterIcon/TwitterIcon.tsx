import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

const TwitterIcon: React.FC<SvgProps> = ({ width = 32, height = 32, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        d="M16.89 4.12h2.6l-5.7 6.69 6.7 9.1h-5.24l-4.1-5.52-4.7 5.52H3.83l6.09-7.15L3.5 4.12h5.38l3.71 5.05 4.3-5.05Zm-.92 14.19h1.45L8.09 5.64H6.54l9.43 12.67Z"
        fill={color || theme.iconPrimary}
      />
    </Svg>
  )
}

export default React.memo(TwitterIcon)
