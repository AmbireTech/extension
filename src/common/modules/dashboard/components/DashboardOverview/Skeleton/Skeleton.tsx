import React from 'react'
import { View } from 'react-native'

import SkeletonLoader from '@common/components/SkeletonLoader'
import { isMobile, isWeb } from '@common/config/env'
import spacings from '@common/styles/spacings'

const Skeleton = () => {
  return (
    <View style={[spacings.phSm, isWeb && spacings.ptSm, spacings.mbMi]}>
      {/* The card's height: 12 taller since its header row is 44 and its padding 12 */}
      <SkeletonLoader width="100%" height={isMobile ? 234 : 238} />
    </View>
  )
}

export default React.memo(Skeleton)
