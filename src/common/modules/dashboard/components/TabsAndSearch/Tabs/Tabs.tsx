import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ColorValue, LayoutChangeEvent, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import {
  defiPositionsOnDisabledNetworksBannerId,
  getCurrentAccountBanners
} from '@ambire-common/libs/banners/banners'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import usePendingSafeTransactions from '@common/modules/dashboard/hooks/usePendingSafeTransactions'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles, { TABS_PADDING } from './styles'
import Tab from './Tab'
import { TabType } from './Tab/Tab'

import type { ActivityController } from '@ambire-common/controllers/activity/activity'
import type { SelectedAccountController } from '@ambire-common/controllers/selectedAccount/selectedAccount'

// The tabs row is rendered above the dashboard pages on mobile, so it must not
// re-render on every controller update it isn't reading anything from.
const selectActivityBanners = (state: ActivityController) => state.banners
const selectAccountAddr = (state: SelectedAccountController) => state.account?.addr
const selectSelectedAccountBanners = (state: SelectedAccountController) => state.banners

interface Props {
  openTab: TabType
  setOpenTab: React.Dispatch<React.SetStateAction<TabType>>
  handleChangeQuery: (openTab: string) => void
  /** The tabs to show, in their usual order. All by default. */
  tabs?: TabType[]
}

const TABS: {
  type: TabType
  tabLabel: string
  disabled?: boolean
  testID?: string
}[] = [
  {
    testID: 'tab-tokens',
    type: 'tokens',
    tabLabel: 'Tokens'
  },
  {
    testID: 'tab-defi',
    type: 'defi',
    tabLabel: 'DeFi'
  },
  {
    testID: 'tab-nft',
    type: 'collectibles',
    tabLabel: 'NFT'
  },
  {
    testID: 'tab-activity',
    type: 'activity',
    tabLabel: 'Activity'
  }
]

// How the selected segment slides to the pressed tab, like an iOS segmented control
const INDICATOR_TIMING = { duration: 320, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }

const Tabs: React.FC<Props> = ({ openTab, setOpenTab, handleChangeQuery, tabs }) => {
  const { styles, theme } = useTheme(getStyles)
  const { state: banners } = useController('ActivityController', selectActivityBanners)
  const { state: accountAddr } = useController('SelectedAccountController', selectAccountAddr)
  const { state: defiBanners } = useController(
    'SelectedAccountController',
    selectSelectedAccountBanners
  )
  const { totalPendingCount } = usePendingSafeTransactions()

  const currentDefiBanners = useMemo(
    () =>
      getCurrentAccountBanners(defiBanners, accountAddr).filter(
        ({ id }) => id === defiPositionsOnDisabledNetworksBannerId
      ),
    [defiBanners, accountAddr]
  )

  const currentAccountBanners = useMemo(() => {
    return getCurrentAccountBanners(banners, accountAddr)
  }, [banners, accountAddr])

  const visibleTabs = useMemo(
    () => (tabs ? TABS.filter(({ type }) => tabs.includes(type)) : TABS),
    [tabs]
  )

  const [trackWidth, setTrackWidth] = useState(0)
  const onTrackLayout = useCallback(
    ({ nativeEvent: { layout } }: LayoutChangeEvent) => setTrackWidth(layout.width),
    []
  )
  const segmentWidth = trackWidth ? (trackWidth - TABS_PADDING * 2) / visibleTabs.length : 0
  const openTabIndex = Math.max(
    visibleTabs.findIndex(({ type }) => type === openTab),
    0
  )
  const indicatorX = useSharedValue(0)
  const isIndicatorPlacedRef = useRef(false)

  useEffect(() => {
    if (!segmentWidth) return
    const x = openTabIndex * segmentWidth
    // The first placement jumps, so the segment doesn't slide in from the first tab on mount
    if (!isIndicatorPlacedRef.current) {
      isIndicatorPlacedRef.current = true
      indicatorX.set(x)
      return
    }
    indicatorX.set(withTiming(x, INDICATOR_TIMING))
  }, [indicatorX, openTabIndex, segmentWidth])

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.get() }]
  }))

  const pendingBanner = useMemo(() => {
    return currentAccountBanners.find((b) => b.category === 'pending-to-be-confirmed-acc-ops')
  }, [currentAccountBanners])

  const failedBanner = useMemo(() => {
    return currentAccountBanners.find((b) => b.category === 'failed-acc-ops')
  }, [currentAccountBanners])

  return (
    <View style={styles.container} onLayout={onTrackLayout} accessibilityRole="tablist">
      {!!segmentWidth && (
        <Animated.View
          style={[styles.indicator, { width: segmentWidth }, indicatorAnimatedStyle]}
        />
      )}
      {visibleTabs.map(({ type, tabLabel, disabled, testID }) => {
        const isActive = openTab === type

        const withBadge =
          (type === 'activity' && !isActive && (!!pendingBanner || !!failedBanner)) ||
          (type === 'defi' && currentDefiBanners.length > 0)
        let badgeText
        let badgeTextAppearance: ColorValue | undefined
        let badgeBorderColor: ColorValue | undefined

        if (type === 'activity') {
          if (failedBanner) {
            badgeBorderColor = theme.errorDecorative
            badgeText = failedBanner.meta!.accountOpsCount
            badgeTextAppearance = theme.errorText
          }

          if (pendingBanner) {
            badgeText = pendingBanner.meta!.accountOpsCount
            badgeTextAppearance = theme.info300
          }
        }

        if (type === 'defi' && currentDefiBanners.length > 0) {
          badgeBorderColor = theme.info300
          badgeTextAppearance = theme.info300
          badgeText = 1
        }

        return (
          <Tab
            key={type}
            testID={testID}
            openTab={openTab}
            tab={type}
            tabLabel={tabLabel}
            setOpenTab={setOpenTab}
            handleChangeQuery={handleChangeQuery}
            disabled={disabled}
          >
            {!!withBadge && (
              <View
                style={[
                  flexbox.alignCenter,
                  flexbox.justifyCenter,
                  {
                    // 6 because of the border of the badge
                    marginLeft: 6,
                    width: 18,
                    height: 18
                  }
                ]}
              >
                {type === 'activity' && !!pendingBanner ? (
                  <Spinner
                    style={{ width: '100%', height: '100%', position: 'absolute' }}
                    variant="info"
                  />
                ) : (
                  <View
                    style={{
                      width: '100%',
                      height: '100%',
                      position: 'absolute',
                      borderRadius: 50,
                      borderWidth: 2,
                      borderColor: badgeBorderColor
                    }}
                  />
                )}
                <Text
                  fontSize={10}
                  color={badgeTextAppearance}
                  style={{ marginTop: 2, lineHeight: 12 }}
                >
                  {badgeText}
                </Text>
              </View>
            )}
            {type === 'activity' && !!totalPendingCount && (
              <View
                style={[
                  flexbox.alignCenter,
                  flexbox.justifyCenter,
                  styles.pendingBadge,
                  spacings.phMi
                ]}
              >
                <Text
                  fontSize={10}
                  color={theme.primaryAccent}
                  // Same nudge as the badge above: the font sits the digits above the center
                  style={[{ lineHeight: 12 }, isMobile && { marginTop: 2 }]}
                >
                  {totalPendingCount}
                </Text>
              </View>
            )}
          </Tab>
        )
      })}
    </View>
  )
}

export default React.memo(Tabs)
