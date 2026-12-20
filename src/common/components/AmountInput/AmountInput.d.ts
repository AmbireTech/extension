import { ViewStyle } from 'react-native'

import { InputProps } from '@common/components/Input'
import { TextType } from '@common/components/Text'

export interface AmountInputProps extends InputProps {
  type: 'fiat' | 'token'
  inputTestId?: string
  /** The text type of the amount. Defaults to `bigNumber`, the amount being typed */
  textType?: TextType
  inputWrapperStyle?: ViewStyle
  textAlign?: 'left' | 'right' | 'center'
  /** The most decimals the field accepts, passed through to NumberInput. */
  precision?: number
}

declare const AmountInput: React.FC<AmountInputProps>

export default AmountInput
