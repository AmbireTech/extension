import React, { FC, ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'

/** A row of the card: what it is about and what it means for the user */
export type PrivacyInfoItem = {
  id: string
  title: string
  description: string
}

type Props = {
  title?: string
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
      {!!title && (
        <Text fontSize={12} weight="medium" appearance="secondaryText" style={spacings.mbTy}>
          {title}
        </Text>
      )}
      <View
        style={[
          common.borderRadiusPrimary,
          spacings.phSm,
          spacings.pvTy,
          { backgroundColor: theme.secondaryBackground }
        ]}
      >
        {items?.map(({ id, title: itemTitle, description }, index) => (
          <View
            key={id}
            style={[
              spacings.pvTy,
              index !== items.length - 1 && {
                borderBottomWidth: 1,
                borderBottomColor: theme.secondaryBorder
              }
            ]}
          >
            <Text fontSize={14} weight="medium">
              {itemTitle}
            </Text>
            <Text fontSize={12} appearance="secondaryText" style={spacings.mtMi}>
              {description}
            </Text>
          </View>
        ))}
        {children}
      </View>
    </View>
  )
}

export default React.memo(PrivacyInfoCard)
