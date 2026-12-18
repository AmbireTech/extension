import React, { FC } from 'react'
import { ColorValue, View } from 'react-native'

import NameServiceIcon from '@common/components/NameServiceIcon'
import { ReverseLookupResult } from '@common/hooks/useReverseLookup/useReverseLookup'
import spacings from '@common/styles/spacings'

const DomainBadge: FC<
  Pick<ReverseLookupResult, 'name' | 'type'> & {
    color?: ColorValue
  }
> = ({ name, type, color }) => {
  if (!name && !type) return null

  return (
    <View style={{ zIndex: 2, borderRadius: 50, ...spacings.mrMi }}>
      {!!type && <NameServiceIcon id={type} size={16} color={color} />}
    </View>
  )
}

export default React.memo(DomainBadge)
