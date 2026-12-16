import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const InvisibilityIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 28 28" {...rest}>
      <Path
        fill={color || theme.iconPrimary}
        d="M11.336 12.29a3.167 3.167 0 0 0 4.373 4.373l1.078 1.078a4.645 4.645 0 0 1-2.787.925l-.24-.006a4.668 4.668 0 0 1-4.421-4.42L9.333 14c0-1.045.344-2.01.925-2.788l1.078 1.078Zm2.904-2.951A4.667 4.667 0 0 1 18.666 14l-.006.24a4.66 4.66 0 0 1-.156.976l-1.342-1.342a3.165 3.165 0 0 0-3.038-3.038l-1.342-1.342A4.673 4.673 0 0 1 14 9.333l.24.006Z"
      />
      <Path
        fill={color || theme.iconPrimary}
        fillRule="evenodd"
        d="m8.743 9.697-.188.136c-1.608 1.184-2.894 2.613-3.664 3.566-.207.256-.31.388-.372.494-.044.074-.041.092-.041.107s-.003.033.04.107c.063.106.166.238.373.494.77.953 2.056 2.382 3.664 3.566 1.615 1.19 3.487 2.083 5.445 2.083 1.433 0 2.82-.48 4.093-1.203l1.096 1.096c-1.518.922-3.283 1.607-5.189 1.607-2.407 0-4.59-1.09-6.334-2.375-1.75-1.29-3.129-2.825-3.942-3.832-.331-.41-.746-.87-.746-1.543 0-.673.415-1.133.746-1.543.813-1.007 2.192-2.543 3.942-3.832l.002-.003 1.075 1.075ZM14 6.25c2.408 0 4.59 1.09 6.334 2.375 1.75 1.29 3.13 2.825 3.943 3.832.33.41.746.87.746 1.543 0 .673-.415 1.133-.746 1.543a23.415 23.415 0 0 1-2.657 2.789l-1.062-1.063a21.865 21.865 0 0 0 2.552-2.668c.206-.256.31-.388.372-.494.044-.074.04-.092.04-.107s.004-.033-.04-.107c-.063-.106-.166-.238-.372-.494-.77-.953-2.056-2.382-3.664-3.566C17.83 8.643 15.958 7.75 14 7.75c-.855 0-1.694.169-2.502.46l-1.152-1.152c1.131-.491 2.36-.808 3.654-.808Z"
        clipRule="evenodd"
      />
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(28, width)}
        d="M5.833 2.333 24.5 21"
      />
    </Svg>
  )
}

export default React.memo(InvisibilityIcon)
