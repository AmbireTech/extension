import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import {
  CORNER_BADGE_PLUS_PATH,
  getGlyphStrokeWidth,
  RECOVERY_PHRASE_WORDS_PATH,
  SHIELD_OPEN_TOP_RIGHT_PATH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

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
        d={`${SHIELD_OPEN_TOP_RIGHT_PATH}${RECOVERY_PHRASE_WORDS_PATH}${CORNER_BADGE_PLUS_PATH}`}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(AddFromCurrentRecoveryPhraseIcon)
