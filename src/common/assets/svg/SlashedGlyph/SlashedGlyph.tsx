import React, { ReactNode, useId } from 'react'
import { ColorValue } from 'react-native'
import { G, Mask, NumberProp, Path, Rect } from 'react-native-svg'

import { SLASH_PATH } from '@common/assets/svg/glyphs'

type Props = {
  color: ColorValue
  strokeWidth: NumberProp
  /** The drawing being crossed out, on the 24 grid */
  children: ReactNode
}

/**
 * Crosses out a glyph with `SLASH_PATH` and cuts a gap of one line on each side of the slash,
 * so the slash reads as a slash and not as one more line of the drawing. Goes inside a 24 grid
 * `Svg`.
 */
const SlashedGlyph = ({ color, strokeWidth, children }: Props) => {
  const maskId = useId().replaceAll(':', '')

  return (
    <>
      <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <Rect width="24" height="24" fill="white" />
        <Path
          d={SLASH_PATH}
          stroke="black"
          strokeWidth={Number(strokeWidth) * 3}
          strokeLinecap="round"
        />
      </Mask>
      <G mask={`url(#${maskId})`}>{children}</G>
      <Path d={SLASH_PATH} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </>
  )
}

export default React.memo(SlashedGlyph)
