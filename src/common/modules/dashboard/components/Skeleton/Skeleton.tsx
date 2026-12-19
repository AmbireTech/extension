import React from 'react'
import { View } from 'react-native'

import LayoutWrapper from '@common/components/LayoutWrapper'
import SkeletonLoader from '@common/components/SkeletonLoader'
import DashboardOverviewSkeleton from '@common/modules/dashboard/components/DashboardOverview/Skeleton'
import TabsAndSearchSkeleton from '@common/modules/dashboard/components/TabsAndSearch/Skeleton'
import TokensSkeleton from '@common/modules/dashboard/components/Tokens/TokensSkeleton'
import useBanners from '@common/modules/dashboard/hooks/useBanners'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { DASHBOARD_EDGE_STYLE } from '@common/modules/dashboard/helpers/dashboardEdge'
import commonWebStyles from '@web/styles/utils/common'

const Skeleton = () => {
  const [controllerBanners] = useBanners()

  return (
    <LayoutWrapper>
      <View style={flexbox.flex1}>
        <DashboardOverviewSkeleton />
        <View style={[commonWebStyles.contentContainer, DASHBOARD_EDGE_STYLE, spacings.ptTy]}>
          {controllerBanners.map((banner) => (
            <SkeletonLoader key={banner.id} height={61} width="100%" style={spacings.mbTy} />
          ))}
          <TabsAndSearchSkeleton />
          <TokensSkeleton />
        </View>
      </View>
    </LayoutWrapper>
  )
}

export default React.memo(Skeleton)
