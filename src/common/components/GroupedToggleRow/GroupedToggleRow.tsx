import React, { ReactNode } from 'react'
import { View } from 'react-native'

import ListRow from '@common/components/ListRow'
import Text from '@common/components/Text'
import Toggle from '@common/components/Toggle'
import useTheme from '@common/hooks/useTheme'
import { BORDER_RADIUS_CARD, getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The card around a list of `GroupedToggleRow`. The caller sets its background. */
export const GROUPED_CARD_STYLE = {
  borderRadius: BORDER_RADIUS_CARD,
  overflow: 'hidden' as const
}

const ICON_TILE_SIZE = 40
const ICON_TILE_STYLE = {
  height: ICON_TILE_SIZE,
  borderRadius: getIconTileRadius(ICON_TILE_SIZE),
  ...flexbox.center
}
const SUBTITLE_STYLE = { lineHeight: 18 }

interface Props {
  icon: ReactNode
  /** Set it when the logos in the list are wider than a square tile. */
  iconTileWidth?: number
  title: string
  subtitle?: string
  /** Shown below the title, for content that is more than plain text. */
  badge?: ReactNode
  /** Every row but the last has a line under it */
  hasSeparator: boolean
  isOn: boolean
  onToggle: (isOn: boolean) => void
  toggleTestID: string
}

/** A setting in a grouped card: a `ListRow` with its logo on a tile and a switch on the right. */
const GroupedToggleRow = ({
  icon,
  iconTileWidth = ICON_TILE_SIZE,
  title,
  subtitle,
  badge,
  hasSeparator,
  isOn,
  onToggle,
  toggleTestID
}: Props) => {
  const { theme } = useTheme()

  return (
    <ListRow
      icon={
        <View
          style={[
            ICON_TILE_STYLE,
            { width: iconTileWidth, backgroundColor: theme.primaryBackground }
          ]}
        >
          {icon}
        </View>
      }
      title={title}
      subtitle={
        (!!subtitle || !!badge) && (
          <>
            {!!subtitle && (
              <Text fontSize={13} appearance="secondaryText" style={SUBTITLE_STYLE}>
                {subtitle}
              </Text>
            )}
            {badge}
          </>
        )
      }
      right={<Toggle testID={toggleTestID} isOn={isOn} onToggle={onToggle} />}
      hasSeparator={hasSeparator}
    />
  )
}

export default React.memo(GroupedToggleRow)
