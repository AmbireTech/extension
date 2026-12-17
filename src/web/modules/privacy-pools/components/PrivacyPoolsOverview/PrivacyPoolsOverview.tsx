import React, { FC, useCallback, useState } from 'react'
import { Pressable, View } from 'react-native'

import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import DashboardBalance, {
  BALANCE_HEIGHT
} from '@common/modules/dashboard/components/DashboardBalance'
import DashboardHeader from '@common/modules/dashboard/components/DashboardHeader'
import {
  OVERVIEW_CARD_GAP,
  OVERVIEW_CARD_INSET_STYLE,
  OVERVIEW_CARD_PADDING,
  OVERVIEW_CARD_RADIUS
} from '@common/modules/dashboard/components/DashboardOverview/DashboardOverview'
import OverviewCollapsible from '@common/modules/dashboard/components/DashboardOverview/OverviewCollapsible'
import type { OverviewCollapsibleProps } from '@common/modules/dashboard/components/DashboardOverview/OverviewCollapsible/OverviewCollapsible'
import RefreshIcon from '@common/modules/dashboard/components/DashboardOverview/RefreshIcon'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import PrivacyPoolsActions from './PrivacyPoolsActions'
import PrivacyPoolsOverviewBackground from './PrivacyPoolsOverviewBackground'

import type { WalletStateController } from '@common/controllers/wallet-state'

interface Props {
  /** Whether any network has been read. A first read can take long, so the card shows before it. */
  hasSyncedAnyChain: boolean
  isSyncing: boolean
  /** Whether a network could not be read, so the balance may be incomplete. */
  hasSyncError: boolean
  /** USD value of the approved and the pending part, matching the rows below. */
  totalPrivateBalance: number
  /** Only while the controllers load, as there is no form to open yet - see `PrivacyPoolsDashboardShell` */
  isSendDisabled?: boolean
  onRefresh: () => void
  onSend: () => void
  /** Opens the guide on how a Privacy Pools account works */
  onAbout: () => void
  /**
   * The balance and the actions collapse as on the regular dashboard: the pages slide over them,
   * see `DashboardOverview`.
   */
  onCollapsibleHeightChange?: OverviewCollapsibleProps['onHeightChange']
}

const selectIsPrivacyModeEnabled = (state: WalletStateController) => state.isPrivacyModeEnabled

// Fixed light colors, not theme ones: the card sits on the dark PrivacyPoolsOverviewBackground
const PRIMARY_TEXT_COLOR = '#FFFFFF'
const ICON_COLOR = '#E3E6EB'
const REFRESH_BUTTON_SIZE = 28

/** `DashboardOverview` for a Privacy Pools account. */
const PrivacyPoolsOverview: FC<Props> = ({
  hasSyncedAnyChain,
  isSyncing,
  hasSyncError,
  totalPrivateBalance,
  isSendDisabled = false,
  onRefresh,
  onSend,
  onAbout,
  onCollapsibleHeightChange
}) => {
  const { theme } = useTheme()
  const { state: isPrivacyModeEnabled, dispatch: walletStateDispatch } = useController(
    'WalletStateController',
    selectIsPrivacyModeEnabled
  )
  const [isBalanceHovered, setIsBalanceHovered] = useState(false)

  const togglePrivacyMode = useCallback(() => {
    walletStateDispatch({ type: 'method', params: { method: 'togglePrivacyMode', args: [] } })
  }, [walletStateDispatch])

  // On hover like the dashboard's, while reading (the balance is not final) and after a failed read
  const shouldShowRefreshButton =
    hasSyncedAnyChain && (isBalanceHovered || isSyncing || hasSyncError)

  return (
    <View style={[OVERVIEW_CARD_INSET_STYLE, { marginBottom: OVERVIEW_CARD_GAP }]}>
      <View
        style={[
          {
            borderRadius: OVERVIEW_CARD_RADIUS,
            paddingTop: OVERVIEW_CARD_PADDING,
            paddingHorizontal: OVERVIEW_CARD_PADDING,
            // The rest of the open padding is covered together with the content
            paddingBottom: OVERVIEW_CARD_PADDING,
            overflow: 'hidden'
          }
        ]}
      >
        <PrivacyPoolsOverviewBackground />
        <View style={{ zIndex: 2 }}>
          <DashboardHeader />
          <OverviewCollapsible onHeightChange={onCollapsibleHeightChange}>
            <View style={[{ width: '100%' }, spacings.mb, flexbox.alignCenter]}>
              <View
                style={[
                  flexbox.directionRow,
                  flexbox.alignCenter,
                  flexbox.justifyCenter,
                  spacings.mbMi,
                  { height: BALANCE_HEIGHT, width: '100%' }
                ]}
                onMouseEnter={() => setIsBalanceHovered(true)}
                onMouseLeave={() => setIsBalanceHovered(false)}
              >
                {/* Placeholder matching the refresh button size to keep the balance centered */}
                <View style={{ width: REFRESH_BUTTON_SIZE, height: REFRESH_BUTTON_SIZE }} />
                <View style={[flexbox.alignCenter, spacings.mhTy]}>
                  <DashboardBalance
                    // Only during the first read: $0.00 otherwise, so the card keeps one height
                    // whether the account is read, empty or waiting for its phrase backup
                    variant={isSyncing && !hasSyncedAnyChain ? 'skeleton' : 'ready'}
                    totalAmount={totalPrivateBalance}
                    color={hasSyncError ? theme.warningDecorative2 : PRIMARY_TEXT_COLOR}
                    isPrivacyModeEnabled={isPrivacyModeEnabled}
                    onPress={togglePrivacyMode}
                    testID="privacy-pools-balance"
                  />
                </View>
                <Pressable
                  testID="privacy-pools-refresh-button"
                  style={({ hovered }: any) => ({
                    width: REFRESH_BUTTON_SIZE,
                    height: REFRESH_BUTTON_SIZE,
                    opacity: shouldShowRefreshButton ? (hovered ? 1 : 0.7) : 0
                  })}
                  onPress={onRefresh}
                  disabled={!hasSyncedAnyChain || isSyncing}
                  onHoverIn={() => setIsBalanceHovered(true)}
                  hitSlop={10}
                >
                  <RefreshIcon
                    spin={isSyncing}
                    color={ICON_COLOR}
                    width={REFRESH_BUTTON_SIZE}
                    height={REFRESH_BUTTON_SIZE}
                  />
                </Pressable>
              </View>
            </View>
            {/* Enabled without tokens too, like the regular Send: the form says there are none */}
            <PrivacyPoolsActions
              onSend={onSend}
              isSendDisabled={isSendDisabled}
              onAbout={onAbout}
            />
          </OverviewCollapsible>
        </View>
      </View>
    </View>
  )
}

export default React.memo(PrivacyPoolsOverview)
