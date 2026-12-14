import React, { FC } from 'react'
import { StyleProp, ViewStyle } from 'react-native'

import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { THEME_TYPES, ThemeType } from '@common/styles/themeConfig'

import Button, { Props as CommonButtonProps } from '../Button/Button'
import Spinner from '../Spinner'

type SpinnerVariant = React.ComponentProps<typeof Spinner>['variant']

/** The default spinner matches `onAccent`: dark on the light dark-theme accent, white elsewhere */
const getDefaultSpinnerVariant = (
  type: CommonButtonProps['type'],
  themeType: ThemeType
): SpinnerVariant => {
  const isPrimary = !type || type === 'primary'
  if (isPrimary && themeType === THEME_TYPES.DARK) return 'black'

  return 'white'
}

type Props = Omit<CommonButtonProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>
  isLoading?: boolean
  icon?: React.ReactNode
  spinnerVariant?: SpinnerVariant
}

const ButtonWithLoader: FC<Props> = ({ style, isLoading, icon, spinnerVariant, ...rest }) => {
  const { themeType } = useTheme()

  return (
    <Button
      style={[
        {
          minWidth: 104
        },
        isLoading ? spacings.pr0 : {},
        style
      ]}
      hasBottomSpacing={false}
      {...rest}
    >
      {isLoading && (
        <Spinner
          variant={spinnerVariant ?? getDefaultSpinnerVariant(rest.type, themeType)}
          style={{
            width: 32,
            height: 32
          }}
        />
      )}
      {!isLoading && icon}
    </Button>
  )
}

export default ButtonWithLoader
