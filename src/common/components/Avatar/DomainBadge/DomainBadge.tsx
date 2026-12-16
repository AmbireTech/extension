import React, { FC } from 'react'
import { ColorValue, View } from 'react-native'

import EnsLogo from '@common/assets/svg/EnsLogo'
import GnsLogo from '@common/assets/svg/GnsLogo'
import NamoshiLogo from '@common/assets/svg/NamoshiLogo'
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
      {type === 'ens' && <EnsLogo width={16} height={16} color={color} />}
      {type === 'namoshi' && <NamoshiLogo width={16} height={16} isActive color={color} />}
      {type === 'gns' && <GnsLogo width={16} height={16} isActive color={color} />}
    </View>
  )
}

export default React.memo(DomainBadge)
