import React, { FC, ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'

import PrivacyItemIcon, { PrivacyItemIconType } from '@common/assets/svg/PrivacyItemIcon'
import ItemPanel from '@common/components/ItemPanel'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

/** A row of the card: what it is about and what it means for the user */
export type PrivacyInfoItem = {
  id: string
  icon: PrivacyItemIconType
  title: string
  description: string
}

type Props = {
  title: string
  items?: PrivacyInfoItem[]
  /** Shown below the items, for a card with more than a list */
  children?: ReactNode
  style?: ViewStyle
}

const ICON_TILE_SIZE = 32

/** A titled card that lists what a privacy mode turns off or shares, one item per row */
const PrivacyInfoCard: FC<Props> = ({ title, items, children, style }) => {
  const { theme } = useTheme()

  return (
    <View style={style}>
      <Text fontSize={12} weight="medium" appearance="secondaryText" style={spacings.mbTy}>
        {title}
      </Text>
      <ItemPanel style={spacings.pvTy}>
        {items?.map(({ id, icon, title: itemTitle, description }, index) => (
          <View
            key={id}
            style={[
              flexbox.directionRow,
              flexbox.alignStart,
              spacings.pvTy,
              index !== items.length - 1 && {
                borderBottomWidth: 1,
                borderBottomColor: theme.secondaryBorder
              }
            ]}
          >
            <View
              style={[
                flexbox.center,
                spacings.mrSm,
                {
                  width: ICON_TILE_SIZE,
                  height: ICON_TILE_SIZE,
                  borderRadius: 10,
                  backgroundColor: theme.primaryBackground
                }
              ]}
            >
              <PrivacyItemIcon type={icon} />
            </View>
            <View style={flexbox.flex1}>
              <Text fontSize={14} weight="medium">
                {itemTitle}
              </Text>
              <Text fontSize={12} appearance="secondaryText" style={spacings.mtMi}>
                {description}
              </Text>
            </View>
          </View>
        ))}
        {children}
      </ItemPanel>
    </View>
  )
}

export default React.memo(PrivacyInfoCard)
