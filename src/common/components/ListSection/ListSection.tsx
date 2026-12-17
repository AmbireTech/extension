import React, { ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'

import SectionHeading from '@common/components/SectionHeading'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

/** The grouped card's corners, from the design */
const CARD_RADIUS = 24

interface Props {
  /** The section heading over the card */
  title?: string
  /**
   * `ListRow`s, or components that pass their `hasSeparator` on to one. Each of them but the last
   * gets a separator under it
   */
  children: ReactNode
  style?: ViewStyle
  testID?: string
}

/** A group of `ListRow`s in one card, under an optional heading, like an iOS grouped list */
const ListSection = ({ title, children, style, testID }: Props) => {
  const { theme } = useTheme()
  // Without the empty slots of rows that are shown only sometimes, so the last row is the real one
  const rows = React.Children.toArray(children).filter(React.isValidElement)

  return (
    <View style={style} testID={testID}>
      {!!title && <SectionHeading style={spacings.mbTy}>{title}</SectionHeading>}
      <View
        style={{
          borderRadius: CARD_RADIUS,
          borderWidth: 1,
          borderColor: theme.cardBorder,
          backgroundColor: theme.primaryBackground,
          overflow: 'hidden'
        }}
      >
        {rows.map((row, index) =>
          React.cloneElement(row as React.ReactElement<{ hasSeparator?: boolean }>, {
            hasSeparator: index < rows.length - 1
          })
        )}
      </View>
    </View>
  )
}

export default React.memo(ListSection)
