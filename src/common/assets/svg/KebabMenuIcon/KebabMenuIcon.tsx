import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

const KebabMenuIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M12 3.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M12 10.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M12 17.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5"
        fill={color || theme.iconPrimary}
      />
    </Svg>
  )
}

export default React.memo(KebabMenuIcon)
