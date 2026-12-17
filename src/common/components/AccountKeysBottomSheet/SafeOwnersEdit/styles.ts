import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  card: ViewStyle
  divider: ViewStyle
  removedOwner: ViewStyle
  removeOwnerButton: ViewStyle
  addOwnerIcon: ViewStyle
  disabled: ViewStyle
  progressTrack: ViewStyle
  progressFill: ViewStyle
}

const ADD_OWNER_ICON_SIZE = 32
/** As big as the remove button of a new owner field, see `SafeCreateOwnerField` */
const REMOVE_OWNER_BUTTON_SIZE = 32
const PROGRESS_HEIGHT = 6

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // As the cards of Safe create, so editing looks like creating
    card: {
      borderRadius: BORDER_RADIUS_CARD,
      ...spacings.phSm,
      borderWidth: 1,
      borderColor: theme.secondaryBorder,
      backgroundColor: theme.secondaryBackground
    },
    divider: {
      height: 1,
      backgroundColor: theme.secondaryBorder
    },
    removedOwner: {
      opacity: 0.5
    },
    removeOwnerButton: {
      ...flexbox.center,
      width: REMOVE_OWNER_BUTTON_SIZE,
      height: REMOVE_OWNER_BUTTON_SIZE,
      borderRadius: REMOVE_OWNER_BUTTON_SIZE / 2,
      // Sits on a card, so it's a shade lighter than it to stay visible
      backgroundColor: theme.hoverBackground
    },
    addOwnerIcon: {
      ...flexbox.center,
      width: ADD_OWNER_ICON_SIZE,
      height: ADD_OWNER_ICON_SIZE,
      borderRadius: ADD_OWNER_ICON_SIZE / 2,
      backgroundColor: theme.primaryAccent100
    },
    disabled: {
      opacity: 0.4
    },
    progressTrack: {
      height: PROGRESS_HEIGHT,
      borderRadius: PROGRESS_HEIGHT / 2,
      overflow: 'hidden',
      backgroundColor: theme.secondaryBackground
    },
    progressFill: {
      height: PROGRESS_HEIGHT,
      borderRadius: PROGRESS_HEIGHT / 2,
      backgroundColor: theme.successDecorative
    }
  })

export default getStyles
