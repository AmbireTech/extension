import React, { FC } from 'react'
import { View, ViewStyle } from 'react-native'

import AmbireLogoTile from '@common/assets/svg/AmbireLogoTile'
import PrivacyItemIcon, { PrivacyItemIconType } from '@common/assets/svg/PrivacyItemIcon'
import useTheme from '@common/hooks/useTheme'
import { getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The icons of the privacy rows, plus `ambire`: the Ambire logo, which is a tile itself */
export type PrivacyItemIconTileType = PrivacyItemIconType | 'ambire'

type Props = {
  type: PrivacyItemIconTileType
  style?: ViewStyle
}

const TILE_SIZE = 32

/** The icon of a privacy row on a rounded tile, the same in every tab of the privacy setup */
const PrivacyItemIconTile: FC<Props> = ({ type, style }) => {
  const { theme } = useTheme()

  if (type === 'ambire') {
    return (
      <View style={style}>
        <AmbireLogoTile width={TILE_SIZE} withText={false} />
      </View>
    )
  }

  return (
    <View
      style={[
        flexbox.center,
        {
          width: TILE_SIZE,
          height: TILE_SIZE,
          borderRadius: getIconTileRadius(TILE_SIZE),
          backgroundColor: theme.primaryBackground
        },
        style
      ]}
    >
      <PrivacyItemIcon type={type} />
    </View>
  )
}

export default React.memo(PrivacyItemIconTile)
