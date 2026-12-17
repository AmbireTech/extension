import React, { FC } from 'react'
import { View } from 'react-native'

import HeaderButton from '@common/components/HeaderButton'
import getStyles from '@common/components/Select/styles'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import { RenderSelectedOptionParams, SelectProps } from '../types'

type Props = Pick<SelectProps, 'label'> & Pick<RenderSelectedOptionParams, 'toggleMenu'>

const BottomSheetHeader: FC<Props> = ({ label, toggleMenu }) => {
  const { theme } = useTheme(getStyles)

  return (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifySpaceBetween,
        spacings.pvLg,
        spacings.phLg,
        { backgroundColor: theme.secondaryBackground }
      ]}
    >
      <Text fontSize={20} weight="medium">
        {label}
      </Text>
      <HeaderButton type="close" onPress={toggleMenu} />
    </View>
  )
}

export default React.memo(BottomSheetHeader)
