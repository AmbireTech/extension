import React, { FC } from 'react'
import { View } from 'react-native'

import Text from '@common/components/Text'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import { NAME_COLUMN_FLEX } from './NetworkStatusRow'

/** The statuses table header, with columns sized like the rows. */
const NetworkStatusesHeader: FC<{
  networkLabel: string
  columns: { label: string; flex: number }[]
}> = ({ networkLabel, columns }) => {
  return (
    // The sheet's fixed header already sets it apart from the rows, with its own gap
    // 16 in, like the rows, so the columns line up
    <View style={[flexbox.directionRow, spacings.ph]}>
      <View style={{ flex: NAME_COLUMN_FLEX }}>
        <Text type="caption" weight="medium" numberOfLines={1} appearance="secondaryText">
          {networkLabel}
        </Text>
      </View>
      {columns.map(({ label, flex }) => (
        <Text
          key={label}
          type="caption"
          weight="medium"
          numberOfLines={1}
          appearance="secondaryText"
          style={{ flex, textAlign: 'center' }}
        >
          {label}
        </Text>
      ))}
    </View>
  )
}

export default React.memo(NetworkStatusesHeader)
