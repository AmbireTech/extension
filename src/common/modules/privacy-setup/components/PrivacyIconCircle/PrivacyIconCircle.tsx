import React, { FC, ReactNode } from 'react'
import { View } from 'react-native'

import PrivacyIcon from '@common/assets/svg/PrivacyIcon'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const CIRCLE_SIZE = 56

type Props = {
  /** Drawn over the circle, e.g. a badge in its corner */
  children?: ReactNode
}

/** The privacy icon in a circle, at the top of what explains max privacy */
const PrivacyIconCircle: FC<Props> = ({ children }) => {
  const { theme } = useTheme()

  return (
    <View
      style={[
        flexbox.center,
        spacings.mbSm,
        {
          width: CIRCLE_SIZE,
          height: CIRCLE_SIZE,
          borderRadius: CIRCLE_SIZE / 2,
          backgroundColor: theme.secondaryBackground
        }
      ]}
    >
      <PrivacyIcon width={28} height={28} color={theme.primaryAccent} />
      {children}
    </View>
  )
}

export default React.memo(PrivacyIconCircle)
