import React, { FC } from 'react'
import { View } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  text: string
}

/** Says that a privacy mode is the one in use, in place of the button that turns it on */
const PrivacyModeIsOnBadge: FC<Props> = ({ text }) => {
  const { theme } = useTheme()

  return (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifyCenter,
        common.borderRadiusPrimary,
        spacings.pvSm,
        spacings.phTy,
        { backgroundColor: theme.successBackground }
      ]}
    >
      <CheckCircleFilledIcon
        width={14}
        height={14}
        color={theme.successDecorative}
        style={spacings.mrMi}
      />
      <Text fontSize={14} weight="medium" color={theme.successText}>
        {text}
      </Text>
    </View>
  )
}

export default React.memo(PrivacyModeIsOnBadge)
