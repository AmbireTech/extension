import React, { useMemo } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import SkeletonLoader from '@common/components/SkeletonLoader'
import useController from '@common/hooks/useController'
import DashboardBalance, {
  BALANCE_HEIGHT
} from '@common/modules/dashboard/components/DashboardBalance'
import DashboardHeader from '@common/modules/dashboard/components/DashboardHeader'
import {
  OVERVIEW_CARD_PADDING,
  OVERVIEW_CARD_RADIUS
} from '@common/modules/dashboard/components/DashboardOverview/DashboardOverview'
import { OverviewBackground } from '@common/modules/dashboard/components/DashboardOverview/OverviewBackground'
import RefreshIcon from '@common/modules/dashboard/components/DashboardOverview/RefreshIcon'
import Routes from '@common/modules/dashboard/components/Routes'
import TokensSkeleton from '@common/modules/dashboard/components/Tokens/TokensSkeleton'
import {
  getCachedDashboardBalance,
  isCachedDashboardBalanceStale
} from '@common/modules/dashboard/helpers/dashboardBalanceCache'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import { DASHBOARD_EDGE_STYLE } from '@common/modules/dashboard/helpers/dashboardEdge'

interface Props {
  /**
   * Applied to the block holding the token skeletons, so each platform can constrain it
   * the same way its real dashboard content is constrained.
   */
  contentContainerStyle?: StyleProp<ViewStyle>
}

// Instant placeholder shown while the data-heavy controllers load
const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

const DashboardShell = ({ contentContainerStyle }: Props) => {
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { isPrivacyModeEnabled } = useController('WalletStateController').state

  // Read synchronously so the shell paints the last-known balance on its first render.
  // Keyed on the current address (and TTL-checked), so a value from another account
  // can never leak in after switching accounts elsewhere.
  const cachedBalance = useMemo(() => getCachedDashboardBalance(account?.addr), [account?.addr])

  // Show a skeleton when there's no fresh cache, or the last stored balance had
  // balance-affecting errors/warnings (it may be inaccurate).
  const showBalanceSkeleton = !cachedBalance || cachedBalance.hasBalanceAffectingErrors
  const isCachedBalanceStale = useMemo(
    () => !!cachedBalance && isCachedDashboardBalanceStale(cachedBalance),
    [cachedBalance]
  )

  return (
    <>
      <View style={[DASHBOARD_EDGE_STYLE, spacings.mbTy]}>
        <View
          style={[
            {
              borderRadius: OVERVIEW_CARD_RADIUS,
              paddingTop: OVERVIEW_CARD_PADDING,
              paddingHorizontal: OVERVIEW_CARD_PADDING
            },
            // Not a variable but makes it match DashboardOverview exactly 1:1
            { paddingBottom: 18 },
            { overflow: 'hidden' }
          ]}
        >
          <OverviewBackground address={account?.addr || ''} />
          <View style={{ zIndex: 2 }}>
            <DashboardHeader />
            <View style={[flexbox.alignCenter, spacings.pt]}>
              <View style={[{ height: BALANCE_HEIGHT }, flexbox.center, spacings.mbMi]}>
                <DashboardBalance
                  variant={showBalanceSkeleton ? 'skeleton' : 'cached'}
                  totalAmount={cachedBalance?.totalBalance || 0}
                  color="#FFFFFF"
                  isPrivacyModeEnabled={isPrivacyModeEnabled}
                  badge={
                    !showBalanceSkeleton && isCachedBalanceStale ? (
                      <View style={spacings.mrTy}>
                        <RefreshIcon spin color="#E3E6EB" width={20} height={20} />
                      </View>
                    ) : null
                  }
                />
              </View>
              {/* The gas-tank balance is never cached, so it always loads as a skeleton.
              Matches the GasTankButton loading skeleton and the balance block's margin. */}
              <View style={spacings.mb}>
                <SkeletonLoader
                  lowOpacity
                  width={80}
                  height={26}
                  borderRadius={getPillRadius(26)}
                />
              </View>
              <Routes />
            </View>
          </View>
        </View>
      </View>
      <View style={[contentContainerStyle, DASHBOARD_EDGE_STYLE]}>
        <TokensSkeleton />
      </View>
    </>
  )
}

export default React.memo(DashboardShell)
