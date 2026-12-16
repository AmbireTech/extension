import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

const DiscordIcon: React.FC<SvgProps> = ({ width = 32, height = 32, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        d="M18.26 6.53a15.28 15.28 0 0 0-3.72-1.1 9.76 9.76 0 0 0-.48.92c-1.36-.2-2.75-.2-4.11 0a8.98 8.98 0 0 0-.49-.92h-.03a15.23 15.23 0 0 0-3.7 1.1 14.2 14.2 0 0 0-2.63 9.9 15.16 15.16 0 0 0 4.53 2.19l.03-.02a10.2 10.2 0 0 0 .92-1.49.06.06 0 0 0-.03-.03 10 10 0 0 1-1.43-.66v-.03a.06.06 0 0 1 .01-.05 10.15 10.15 0 0 0 .31-.22h.03a11.03 11.03 0 0 0 9.08 0l.02.01a6.1 6.1 0 0 0 .3.24.06.06 0 0 1-.02.07 9.4 9.4 0 0 1-1.44.67.06.06 0 0 0 0 .05 11.45 11.45 0 0 0 .95 1.46h.04a15.11 15.11 0 0 0 4.52-2.23 14.1 14.1 0 0 0-2.66-9.86Zm-9.24 7.9a1.75 1.75 0 0 1 0-3.5 1.75 1.75 0 0 1 0 3.5Zm5.98 0a1.75 1.75 0 0 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z"
        fill={color || theme.iconPrimary}
      />
    </Svg>
  )
}

export default React.memo(DiscordIcon)
