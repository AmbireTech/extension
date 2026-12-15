import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'

const DisabledPasswordRecovery: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 64,
  height = 64,
  color,
  ...rest
}) => {
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        strokeLinejoin="round"
        d="M8.3632 16.8487L4.72665 16.8487L4.72665 20.4852"
        stroke="#96A1B1"
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
      />
      <Path
        strokeLinejoin="round"
        d="M20.2791 14.2183C19.87 15.7452 19.0466 17.1292 17.8999 18.2174C16.7533 19.3055 15.3281 20.0553 13.7819 20.384C12.2357 20.7126 10.6287 20.6073 9.13859 20.0796C7.6485 19.552 6.33335 18.6225 5.33855 17.394"
        stroke="#96A1B1"
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
      />
      <Path
        strokeLinejoin="round"
        d="M15.6368 7.15133L19.2734 7.15133L19.2734 3.51478"
        stroke="#96A1B1"
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
      />
      <Path
        strokeLinejoin="round"
        d="M3.72087 9.78168C4.13 8.25478 4.95341 6.87077 6.10005 5.78264C7.24669 4.69452 8.67191 3.94468 10.2181 3.61602C11.7643 3.28736 13.3713 3.39269 14.8614 3.92036C16.3515 4.44803 17.6666 5.37748 18.6615 6.60596"
        stroke="#96A1B1"
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
      />
      <Path
        strokeLinejoin="round"
        d="M17 14.375H7"
        stroke="#96A1B1"
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
      />
      {/* The masked password is drawn as dots: its asterisks clog at this line width */}
      <Circle cx="7.94" cy="10.94" r="1.1" fill="#96A1B1" />
      <Circle cx="12" cy="10.94" r="1.1" fill="#96A1B1" />
      <Circle cx="16.06" cy="10.94" r="1.1" fill="#96A1B1" />
      <Circle cx={19} cy={5} r={5} fill="#FF7089" />
      <Circle
        strokeLinejoin="round"
        cx={3}
        cy={3}
        r={3}
        transform="matrix(-1 0 0 1 22 2)"
        stroke="white"
        strokeLinecap="round"
      />
      <Path strokeLinecap="round" strokeLinejoin="round" d="M17 7L21.2426 2.75736" stroke="white" />
    </Svg>
  )
}

export default React.memo(DisabledPasswordRecovery)
