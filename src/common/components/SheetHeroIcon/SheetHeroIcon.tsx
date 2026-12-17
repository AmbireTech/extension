import React from 'react'
import { StyleSheet, View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

const HERO_SIZE = 88
const HERO_ICON_SIZE = HERO_SIZE / 2

const styles = StyleSheet.create({
  hero: {
    width: HERO_SIZE,
    height: HERO_SIZE,
    borderRadius: HERO_SIZE / 2,
    alignSelf: 'center'
  }
})

interface Props {
  Icon: React.FC<SvgProps>
}

/** The tinted circle with a large icon in its middle, centered under a sheet's title */
const SheetHeroIcon = ({ Icon }: Props) => {
  const { theme } = useTheme()

  return (
    <View
      style={[
        styles.hero,
        flexbox.center,
        spacings.mbXl,
        { backgroundColor: hexToRgba(theme.primaryAccent, 0.12) }
      ]}
    >
      <Icon width={HERO_ICON_SIZE} height={HERO_ICON_SIZE} color={theme.primaryAccent} />
    </View>
  )
}

export default React.memo(SheetHeroIcon)
