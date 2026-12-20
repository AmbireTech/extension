import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { ROW_TWO_LINES_MIN_HEIGHT } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    container: {
      display: 'flex',
      ...flexbox.directionRow,
      ...flexbox.justifySpaceBetween,
      // A bare row on the dashboard's 16 edge: its icon sits on the 28 column of the header
      // avatar. Two lines make it 64 tall, like every two-line row
      minHeight: ROW_TWO_LINES_MIN_HEIGHT,
      ...spacings.pvSm,
      ...spacings.phSm
    }
  })

export default getStyles
