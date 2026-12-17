import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings, { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
  kindOfMessage: ViewStyle
  warningContainer: ViewStyle
  typedMessageTitleRow: ViewStyle
  typedMessageTitle: TextStyle
  typedMessageTabHeader: ViewStyle
  typedMessageTabButton: ViewStyle
  typedMessageRawContainer: ViewStyle
  typedMessageRawActions: ViewStyle
  typedMessageRawText: TextStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      ...flexbox.flex1
    },
    kindOfMessage: {
      backgroundColor: theme.infoBackground,
      borderColor: theme.infoDecorative,
      borderWidth: 1,
      borderRadius: getPillRadius(24),
      width: 'auto',
      height: 24,
      ...flexbox.justifyCenter,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.ph
    },
    warningContainer: {
      borderWidth: 1,
      backgroundColor: theme.warningBackground,
      borderColor: theme.warningDecorative
    },
    typedMessageTitleRow: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifySpaceBetween,
      minWidth: 0,
      ...spacings.pbMi
    },
    typedMessageTitle: {
      flexShrink: 1,
      ...spacings.mrSm
    },
    typedMessageTabHeader: {
      ...flexbox.directionRow,
      alignSelf: 'stretch',
      borderBottomWidth: 1,
      borderBottomColor: theme.secondaryBorder,
      marginBottom: SPACING_SM
    },
    typedMessageTabButton: {
      paddingVertical: SPACING_TY,
      marginRight: SPACING_TY,
      borderBottomWidth: 2
    },
    typedMessageRawContainer: {
      position: 'relative',
      ...spacings.mtTy
    },
    typedMessageRawActions: {
      position: 'absolute',
      top: 0,
      right: 0,
      zIndex: 1
    },
    typedMessageRawText: {
      ...spacings.prXl
    }
  })

export default getStyles
