import React from 'react'
import { StyleSheet, View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const ICON_CIRCLE_SIZE = 40
const ICON_SIZE = 24

const styles = StyleSheet.create({
  iconCircle: {
    width: ICON_CIRCLE_SIZE,
    height: ICON_CIRCLE_SIZE,
    borderRadius: ICON_CIRCLE_SIZE / 2
  }
})

interface Props {
  Icon: React.FC<SvgProps>
  title: string
  description: string
}

/** A row of a notifications sheet: a grey round icon, a title and one short grey line */
const NotificationInfoRow = ({ Icon, title, description }: Props) => {
  const { theme } = useTheme()

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbLg]}>
      <View
        style={[
          styles.iconCircle,
          flexbox.center,
          spacings.mrSm,
          { backgroundColor: theme.secondaryBackground }
        ]}
      >
        <Icon width={ICON_SIZE} height={ICON_SIZE} color={theme.iconPrimary} />
      </View>
      <View style={flexbox.flex1}>
        <Text fontSize={16} weight="semiBold">
          {title}
        </Text>
        <Text fontSize={14} appearance="secondaryText" style={spacings.mtMi}>
          {description}
        </Text>
      </View>
    </View>
  )
}

export default React.memo(NotificationInfoRow)
