import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

/** The symbol is slightly wider than high, so the default width keeps its 166:160 proportions */
const ASPECT_RATIO = 166 / 160

interface Props extends SvgProps {
  width?: number
  height?: number
}

/**
 * The symbol of MEV Blocker (without its wordmark), e.g. next to its name as an MEV
 * protection service
 */
const MevBlockerLogo: React.FC<Props> = ({
  height = 24,
  width = height * ASPECT_RATIO,
  ...rest
}) => (
  <Svg width={width} height={height} viewBox="0 0 166 160" fill="none" {...rest}>
    <G fill="#f35034">
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="m110.11 0 3.037 27.4086 25.222-11.0705 27.284 47.3238-22.185 16.3381 22.185 16.3381-27.284 47.3239-25.222-11.071-3.037 27.409h-54.5675l-3.037-27.409-25.2216 11.071-27.2839-47.3239 22.1847-16.3381-22.18465838-16.3381 27.28385838-47.3238 25.2216 11.0705 3.037-27.4086zm-53.1575 35.1219h51.7475l25.874 44.8781-25.874 44.878h-51.7475l-25.8738-44.878z"
      />
      <Path d="m108.221 80.0004c0 14.0451-11.37 25.4306-25.3953 25.4306s-25.3951-11.3855-25.3951-25.4306 11.3698-25.4309 25.3951-25.4309 25.3953 11.3858 25.3953 25.4309z" />
    </G>
  </Svg>
)

export default React.memo(MevBlockerLogo)
