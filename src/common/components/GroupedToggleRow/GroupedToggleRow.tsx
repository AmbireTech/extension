import React, { ReactNode } from 'react'
import { View } from 'react-native'

import FatToggle from '@common/components/FatToggle'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The card around a list of `GroupedToggleRow`. The caller sets its background. */
export const GROUPED_CARD_STYLE = {
  ...spacings.ph,
  borderRadius: BORDER_RADIUS_CARD
}

const ICON_TILE_SIZE = 40
const ICON_TILE_STYLE = {
  height: ICON_TILE_SIZE,
  borderRadius: getIconTileRadius(ICON_TILE_SIZE),
  ...flexbox.center
}
const ROW_STYLE = { columnGap: SPACING_SM }
const SEPARATOR_STYLE = { position: 'absolute' as const, top: 0, left: 0, right: 0, height: 1 }

interface Props {
  icon: ReactNode
  /** Set it when the logos in the list are wider than a square tile. */
  iconTileWidth?: number
  title: string
  subtitle?: string
  /** Shown below the title, for content that is more than plain text. */
  badge?: ReactNode
  /** The first row has no line above it. */
  isFirst: boolean
  isOn: boolean
  onToggle: (isOn: boolean) => void
  toggleTestID: string
}

/** A setting in a grouped card, with its logo on a tile and a toggle on the right. */
const GroupedToggleRow = ({
  icon,
  iconTileWidth = ICON_TILE_SIZE,
  title,
  subtitle,
  badge,
  isFirst,
  isOn,
  onToggle,
  toggleTestID
}: Props) => {
  const { theme } = useTheme()

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, ROW_STYLE]}>
      <View
        style={[
          ICON_TILE_STYLE,
          { width: iconTileWidth, backgroundColor: theme.primaryBackground }
        ]}
      >
        {icon}
      </View>
      {/* The line starts after the logo, like an inset list separator */}
      <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}>
        {!isFirst && <View style={[SEPARATOR_STYLE, { backgroundColor: theme.hoverBackground }]} />}
        <View style={[flexbox.flex1, spacings.mrSm]}>
          <Text fontSize={15} weight="medium">
            {title}
          </Text>
          {!!subtitle && (
            // The 18 line height gives the air under the title
            <Text fontSize={13} appearance="secondaryText">
              {subtitle}
            </Text>
          )}
          {badge}
        </View>
        <FatToggle
          testID={toggleTestID}
          isOn={isOn}
          onToggle={onToggle}
          trackStyle={spacings.mr0}
        />
      </View>
    </View>
  )
}

export default React.memo(GroupedToggleRow)
