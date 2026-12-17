import React from 'react'
import { TextStyle } from 'react-native'

import Text from '@common/components/Text'
import spacings from '@common/styles/spacings'

const HEADING_STYLE: TextStyle = { ...spacings.ph, lineHeight: 18 }

interface Props {
  /** Sentence case, never uppercase */
  children: string
  style?: TextStyle
}

/** The heading over a group of rows or cards, 16 in like the rows' text */
const SectionHeading = ({ children, style }: Props) => (
  <Text
    fontSize={13}
    weight="medium"
    appearance="secondaryText"
    role="heading"
    style={[HEADING_STYLE, style]}
  >
    {children}
  </Text>
)

export default React.memo(SectionHeading)
