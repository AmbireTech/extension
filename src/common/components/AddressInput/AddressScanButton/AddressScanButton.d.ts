import { FC } from 'react'
import { StyleProp, ViewStyle } from 'react-native'

import { IconButtonSurface } from '@common/components/IconButton'

export interface AddressScanButtonProps {
  onScanned: (address: string) => void
  /** What the button's circle sits on, see `IconButtonSurface` */
  surface?: IconButtonSurface
  /** Replaces the default space on the button's left */
  style?: StyleProp<ViewStyle>
}

declare const AddressScanButton: FC<AddressScanButtonProps>

export default AddressScanButton
