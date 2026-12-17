import { FC, ReactNode } from 'react'
import { TextProps } from 'react-native'

export type ToggleProps = {
  id?: string
  isOn: boolean
  onToggle: (isOn: boolean) => any
  /** Shown to the right of the switch */
  label?: string
  style?: any
  disabled?: boolean
  stopPropagation?: boolean
  testID?: string
  labelProps?: TextProps
  /** Drawn on the knob, which is white in both themes, so colour it with `surfaceInverse` */
  children?: ReactNode
}

declare const Toggle: FC<ToggleProps>
export default Toggle
