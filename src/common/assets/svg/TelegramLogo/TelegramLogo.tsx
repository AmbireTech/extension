import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

const TelegramLogo: React.FC<SvgProps> = ({ width = 32, height = 32, color, ...rest }) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        d="M17.4 19.61a1.34 1.34 0 0 1-.66-.21l-4.14-3.08-2 1.94a1 1 0 0 1-.83.4l.29-4.24 7.67-7c.1-.08.14-.16.12-.23-.03-.05-.1-.08-.2-.08-.15 0-.3.06-.43.15l-9.48 6.03-4.09-1.3c-.4-.13-.64-.33-.65-.56 0-.27.3-.55.84-.76L19.8 4.46c.13-.05.27-.08.4-.08a.72.72 0 0 1 .6.28 1.3 1.3 0 0 1 .15 1.1L18.23 18.7c-.13.6-.42.92-.83.92Z"
        fill={color || theme.iconPrimary}
      />
    </Svg>
  )
}

export default React.memo(TelegramLogo)
