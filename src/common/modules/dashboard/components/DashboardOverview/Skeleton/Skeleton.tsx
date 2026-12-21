import React from 'react'
import { View } from 'react-native'

import SkeletonLoader from '@common/components/SkeletonLoader'
import { isMobile, isWeb } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { DASHBOARD_EDGE_STYLE } from '@common/modules/dashboard/helpers/dashboardEdge'

const Skeleton = () => {
  return (
    <View style={[DASHBOARD_EDGE_STYLE, isWeb && spacings.ptSm, spacings.mbMi]}>
      {/* The card's height: 12 taller since its header row is 44 and its padding 12 */}
      <SkeletonLoader width="100%" height={isMobile ? 234 : 238} />
    </View>
  )
}

export default React.memo(Skeleton)
