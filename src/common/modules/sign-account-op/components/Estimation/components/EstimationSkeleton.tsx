import React from 'react'

import SkeletonLoader from '@common/components/SkeletonLoader'
import spacings from '@common/styles/spacings'

// The footer's own padding is the space above it
const EstimationSkeleton = () => {
  return <SkeletonLoader width="100%" height={108} style={spacings.mbMi} />
}

export default EstimationSkeleton
