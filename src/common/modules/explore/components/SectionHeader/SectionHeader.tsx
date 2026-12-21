import React, { useState } from 'react'
import { View } from 'react-native'

import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import IconButton, { ICON_BUTTON_SIZES } from '@common/components/IconButton'
import Text from '@common/components/Text'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  icon: React.ReactNode
  title: string
  onPress: () => void
  // Icon-button revealed on hover (e.g. clear recents, disconnect connected apps)
  actionIcon?: React.ReactNode
  actionLabel?: string
  onActionPress?: () => void
}

const SectionHeader = ({ icon, title, onPress, actionIcon, actionLabel, onActionPress }: Props) => {
  const { theme } = useTheme()
  const [isHovered, setIsHovered] = useState(false)
  const hasAction = !!actionIcon && !!actionLabel && !!onActionPress
  const [bindAnim, animStyle] = useCustomHover({
    property: 'opacity',
    values: { from: 1, to: 0.7 }
  })

  return (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifySpaceBetween,
        spacings.pvSm
      ]}
      {...({
        onMouseEnter: () => setIsHovered(true),
        onMouseLeave: () => setIsHovered(false)
      } as any)}
    >
      <AnimatedPressable
        {...bindAnim}
        onPress={onPress}
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          animStyle,
          flexbox.flex1,
          // As tall as the action button, so the header keeps its height when hover reveals it
          hasAction && { minHeight: ICON_BUTTON_SIZES.large }
        ]}
      >
        {icon}
        <Text
          weight="semiBold"
          fontSize={16}
          appearance="primaryText"
          style={{ marginLeft: SPACING_TY }}
        >
          {title}
        </Text>

        <ChevronRightIcon style={spacings.mlSm} />
      </AnimatedPressable>
      {hasAction && isHovered && (
        <IconButton icon={actionIcon} accessibilityLabel={actionLabel} onPress={onActionPress} />
      )}
    </View>
  )
}

export default React.memo(SectionHeader)
