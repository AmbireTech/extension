import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  addressBookButton: ViewStyle
  confirmAddressWrapper: ViewStyle
}

const ADDRESS_BOOK_BUTTON_HEIGHT = isMobile ? 40 : 32

const getStyles = () =>
  StyleSheet.create<Style>({
    confirmAddressWrapper: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...(isMobile ? flexbox.wrap : {})
    },
    addressBookButton: {
      ...spacings.phTy,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...(isMobile && flexbox.justifyCenter),
      height: ADDRESS_BOOK_BUTTON_HEIGHT,
      borderRadius: getPillRadius(ADDRESS_BOOK_BUTTON_HEIGHT)
    }
  })

export default getStyles
