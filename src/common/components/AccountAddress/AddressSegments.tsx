import React, { FC } from 'react'

import Text, { TextAppearance } from '@common/components/Text/Text'

/** A part of a shown address, which is shown in bold when highlighted */
type AddressSegment = {
  /** Where the segment starts in the shown address, unique within it */
  start: number
  text: string
  isHighlighted: boolean
}

type Props = {
  segments: AddressSegment[]
  fontSize: number
  highlightAppearance: TextAppearance
  lineHeight?: number
}

/** Renders address segments as nested mono text, for use inside the address `Text` */
const AddressSegments: FC<Props> = ({ segments, fontSize, highlightAppearance, lineHeight }) => (
  <>
    {segments.map(({ start, text, isHighlighted }) => (
      <Text
        key={start}
        fontSize={fontSize}
        appearance={isHighlighted ? highlightAppearance : 'secondaryText'}
        weight="mono_regular"
        style={[
          // Mono has only a regular font, so the weight makes the highlight a little bolder
          isHighlighted && { fontWeight: '600' },
          !!lineHeight && { lineHeight }
        ]}
      >
        {text}
      </Text>
    ))}
  </>
)

export type { AddressSegment }
export default React.memo(AddressSegments)
