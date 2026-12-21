import React from 'react'
import { View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'
import flexbox from '@common/styles/utils/flexbox'

const TILE_SIZE = 36
/** A badge icon's disc fills 20 of its 24, so it is drawn this big to fill the tile */
const BADGE_ICON_SIZE = (TILE_SIZE * 24) / 20
const ICON_SIZE = 20

interface Props {
  icon: React.FC<SvgProps>
  /** A brand mark drawn on its own disc, so it fills the tile instead of sitting on one */
  isBadge?: boolean
}

/** The 36 circle with a 20 icon that starts a `ListRow` of a grouped list in a sheet */
const ListRowIconTile = ({ icon: Icon, isBadge }: Props) => {
  const { theme } = useTheme()

  return (
    <View
      style={[
        flexbox.center,
        {
          width: TILE_SIZE,
          height: TILE_SIZE,
          borderRadius: TILE_SIZE / 2,
          // White on the grey card; a badge brings its own disc
          backgroundColor: isBadge ? 'transparent' : theme.primaryBackground
        }
      ]}
    >
      {isBadge ? (
        <Icon width={BADGE_ICON_SIZE} height={BADGE_ICON_SIZE} />
      ) : (
        <Icon width={ICON_SIZE} height={ICON_SIZE} />
      )}
    </View>
  )
}

export default React.memo(ListRowIconTile)
