import React, { FC } from 'react'
import { View, ViewStyle } from 'react-native'

import CheckIcon2 from '@common/assets/svg/CheckIcon2'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  text: string
  /** Fills the width, in place of the button that turns the mode on */
  isFullWidth?: boolean
  style?: ViewStyle
}

/** Says that a privacy mode is the one in use */
const PrivacyModeIsOnBadge: FC<Props> = ({ text, isFullWidth, style }) => {
  const { theme } = useTheme()

  return (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifyCenter,
        common.borderRadiusPrimary,
        isFullWidth ? spacings.pvSm : spacings.pvMi,
        spacings.phTy,
        { backgroundColor: theme.successBackground },
        style
      ]}
    >
      <CheckIcon2 width={14} height={14} color={theme.successDecorative} style={spacings.mrMi} />
      <Text fontSize={isFullWidth ? 14 : 12} weight="medium" color={theme.successText}>
        {text}
      </Text>
    </View>
  )
}

export default React.memo(PrivacyModeIsOnBadge)
