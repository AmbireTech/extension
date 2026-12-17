import React from 'react'
import { StyleSheet, View } from 'react-native'

import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'

interface Props {
  title: string
  description: string
  isOn: boolean
  onToggle: () => void
  disabled?: boolean
  /** Shown in the same card under the switch, after a line */
  children?: React.ReactNode
}

const DISABLED_STYLE = { ...spacings.mbTy, opacity: 0.3 }

// With details under it, the card around both has the spacing instead
const getOptionStyle = (hasDetails: boolean, disabled?: boolean) => {
  if (hasDetails) return spacings.mb0
  return disabled ? DISABLED_STYLE : spacings.mbTy
}

const styles = StyleSheet.create({
  separator: { height: 1, marginHorizontal: SPACING }
})

const NotificationToggleOption = ({
  title,
  description,
  isOn,
  onToggle,
  disabled,
  children
}: Props) => {
  const { theme } = useTheme()
  const option = (
    <ControlOption
      title={title}
      description={description}
      forceDescriptionOnMobile
      style={getOptionStyle(!!children, disabled)}
    >
      <FatToggle isOn={isOn} onToggle={onToggle} disabled={disabled} trackStyle={spacings.mr0} />
    </ControlOption>
  )
  if (!children) return option

  return (
    <View
      style={[
        { borderRadius: BORDER_RADIUS_CARD },
        { backgroundColor: theme.secondaryBackground },
        disabled ? DISABLED_STYLE : spacings.mbTy
      ]}
    >
      {option}
      <View style={[styles.separator, { backgroundColor: theme.secondaryBorder }]} />
      <View style={[spacings.ph, spacings.pvSm]}>{children}</View>
    </View>
  )
}

export default React.memo(NotificationToggleOption)
