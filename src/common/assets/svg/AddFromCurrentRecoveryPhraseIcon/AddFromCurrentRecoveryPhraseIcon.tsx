import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, RECOVERY_PHRASE_WORDS_PATH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// The rounded shield of SeedPhraseIcon, open at its top-right corner for the plus
const OPEN_SHIELD_PATH =
  'M13.1 3.45a3 3 0 0 0-2.2 0L5.7 5.55A2 2 0 0 0 4.5 7.4v4.1c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5v-.5'
const PLUS_PATH = 'M18.5 3v5M16 5.5h5'

const AddFromCurrentRecoveryPhraseIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={`${OPEN_SHIELD_PATH}${RECOVERY_PHRASE_WORDS_PATH}${PLUS_PATH}`}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(AddFromCurrentRecoveryPhraseIcon)
