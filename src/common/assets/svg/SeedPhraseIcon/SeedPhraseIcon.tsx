import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, RECOVERY_PHRASE_WORDS_PATH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// A shield with rounded top corners, like the one the icon had before
const SHIELD_PATH =
  'M10.9 3.45a3 3 0 0 1 2.2 0l5.2 2.1A2 2 0 0 1 19.5 7.4v4.1c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V7.4a2 2 0 0 1 1.2-1.85l5.2-2.1Z'

const SeedPhraseIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={`${SHIELD_PATH}${RECOVERY_PHRASE_WORDS_PATH}`}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(SeedPhraseIcon)
