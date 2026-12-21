import React from 'react'
import { View } from 'react-native'

import SkeletonLoader from '@common/components/SkeletonLoader'
import { TABS_HEIGHT } from '@common/modules/dashboard/components/TabsAndSearch/Tabs/styles'
import { getPillRadius } from '@common/styles/utils/common'

import makeStyles from '../styles'

const Skeleton = () => {
  const styles = makeStyles()

  return (
    <View style={[styles.container, { marginHorizontal: 0 }]}>
      <SkeletonLoader width="100%" height={TABS_HEIGHT} borderRadius={getPillRadius(TABS_HEIGHT)} />
    </View>
  )
}

export default React.memo(Skeleton)
