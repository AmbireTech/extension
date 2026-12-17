import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

/**
 * Six dots in two columns, the dot of the ⋮ menu. The view box is the 24 grid cropped to the
 * dots, so they fill the narrow box the rows give them
 */
const DragIndicatorIcon: React.FC<SvgProps> = ({ width = 12.5, height = 20, color }) => (
  <Svg width={width} height={height} viewBox="6 2 12 20">
    <Path
      d="M9 3.75a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M15 3.75a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M9 10.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M15 10.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M9 16.75a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5M15 16.75a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5"
      fill={color}
    />
  </Svg>
)

export default React.memo(DragIndicatorIcon)
