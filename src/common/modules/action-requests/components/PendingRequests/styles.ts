import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import {
  BORDER_RADIUS_CARD,
  BORDER_RADIUS_INNER_CARD,
  getIconTileRadius
} from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  summary: ViewStyle
  summaryContent: ViewStyle
  compactSummaryContent: ViewStyle
  iconStack: ViewStyle
  summaryIcon: ViewStyle
  card: ViewStyle
  cardHeader: ViewStyle
  cardHeaderLeft: ViewStyle
  cardIcon: ViewStyle
  cardTitle: TextStyle
  cardDescription: TextStyle
  cardHumanization: ViewStyle
  cardNetwork: ViewStyle
  sheetHeader: ViewStyle
  openButton: ViewStyle
  waitingPill: ViewStyle
  waitingNote: ViewStyle
  waitingNoteText: TextStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    summary: {
      // The bottom corners of the request header card it hangs under
      borderRadius: 25,
      ...flexbox.center,
      ...spacings.phSm,
      ...spacings.ptMi,
      ...spacings.pbMi,
      minHeight: 44,
      backgroundColor: theme.primaryBackground,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
      borderTopWidth: 0,
      marginTop: -8
    },
    summaryContent: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...flexbox.wrap
    },
    compactSummaryContent: {
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter
    },
    iconStack: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.mrTy
    },
    summaryIcon: {
      borderWidth: 2,
      borderColor: theme.primaryBackground,
      // A 22 app icon in a 2px ring: the icon's tile corners plus the ring
      borderRadius: getIconTileRadius(22) + 2,
      overflow: 'hidden'
    },
    card: {
      ...spacings.phSm,
      ...spacings.pvTy,
      ...spacings.mbSm,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      borderRadius: BORDER_RADIUS_CARD,
      backgroundColor: theme.primaryBackground
    },
    cardHeader: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifySpaceBetween,
      ...spacings.mbMi,
      width: '100%'
    },
    cardHeaderLeft: {
      ...flexbox.flex1,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      minWidth: 0
    },
    cardIcon: {
      ...spacings.mrTy,
      flexShrink: 0
    },
    cardTitle: {
      flexShrink: 1
    },
    cardDescription: {
      width: '100%'
    },
    cardHumanization: {
      ...spacings.mtSm,
      ...spacings.phTy,
      ...spacings.pvTy,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      borderRadius: BORDER_RADIUS_INNER_CARD,
      backgroundColor: theme.secondaryBackground,
      overflow: 'hidden',
      width: '100%'
    },
    cardNetwork: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.mtSm,
      minWidth: 0,
      width: '100%'
    },
    sheetHeader: {
      ...spacings.mbLg
    },
    openButton: {
      ...flexbox.center,
      minWidth: 48,
      minHeight: 44,
      ...spacings.mlTy,
      flexShrink: 0
    },
    waitingPill: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.mlTy,
      ...spacings.phTy,
      ...spacings.pvMi,
      borderRadius: 50,
      backgroundColor: theme.warningBackground,
      flexShrink: 0
    },
    waitingNote: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.mtTy,
      width: '100%'
    },
    waitingNoteText: {
      flexShrink: 1
    }
  })

export default getStyles
