import React, { FC } from 'react'

import Text, { TextAppearance, TextType } from '@common/components/Text/Text'

/** A part of a shown address, which is shown in bold when highlighted */
type AddressSegment = {
  /** Where the segment starts in the shown address, unique within it */
  start: number
  text: string
  isHighlighted: boolean
}

type Props = {
  segments: AddressSegment[]
  textType: TextType
  highlightAppearance: TextAppearance
}

/** Renders address segments as nested mono text, for use inside the address `Text` */
const AddressSegments: FC<Props> = ({ segments, textType, highlightAppearance }) => (
  <>
    {segments.map(({ start, text, isHighlighted }) => (
      <Text
        key={start}
        type={textType}
        appearance={isHighlighted ? highlightAppearance : 'secondaryText'}
        weight="mono_regular"
        // Mono has only a regular font, so the weight makes the highlight a little bolder
        style={isHighlighted && { fontWeight: '600' }}
      >
        {text}
      </Text>
    ))}
  </>
)

export type { AddressSegment }
export default React.memo(AddressSegments)
