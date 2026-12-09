import { ReactNode } from 'react'
import { ViewStyle } from 'react-native'

export interface SettingsSearchProps {
  /** The settings links under the search, which the results replace on mobile */
  children: ReactNode
  style?: ViewStyle
}
