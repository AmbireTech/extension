import React, { FC, ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'

import { PrivacyItemIconType } from '@common/assets/svg/PrivacyItemIcon'
import ItemPanel from '@common/components/ItemPanel'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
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

/** A titled card that lists what a privacy mode turns off or shares, one item per row */
const PrivacyInfoCard: FC<Props> = ({ title, items, children, style }) => {
  const { theme } = useTheme()

  return (
    <View style={style}>
      <Text
        fontSize={12}
        weight="medium"
        appearance="secondaryText"
        style={[spacings.ph, spacings.mbTy]}
      >
        {title}
      </Text>
      {/* The rows pad themselves, 12 above and below each */}
      <ItemPanel style={spacings.pv0}>
        {items?.map(({ id, icon, title: itemTitle, description }, index) => (
          <View
            key={id}
            style={[
              flexbox.directionRow,
              flexbox.alignStart,
              spacings.pvSm,
              index !== items.length - 1 && {
                borderBottomWidth: 1,
                borderBottomColor: theme.secondaryBorder
              }
            ]}
          >
            <PrivacyItemIconTile type={icon} style={spacings.mrSm} />
            <View style={flexbox.flex1}>
              <Text fontSize={14} weight="medium">
                {itemTitle}
              </Text>
              <Text fontSize={12} appearance="secondaryText">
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
