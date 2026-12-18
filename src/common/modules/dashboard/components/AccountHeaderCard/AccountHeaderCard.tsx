import React, { ReactNode } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import AccountData from '@common/components/AccountData'
import useController from '@common/hooks/useController'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

import { OVERVIEW_CARD_PADDING, OVERVIEW_CARD_RADIUS } from '../DashboardOverview/DashboardOverview'
import { OverviewBackground } from '../DashboardOverview/OverviewBackground'

type Props = {
  /** The header row. Defaults to the selected account's pill. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}

const selectAccountAddress = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account?.addr

/**
 * The dashboard's header collapsed to its row: the account's 68 tall card around the 44 account
 * pill. Screens that show the account at their top use it, so they look like the dashboard.
 */
const AccountHeaderCard = ({ children, style }: Props) => {
  const { state: address } = useController('SelectedAccountController', selectAccountAddress)

  return (
    <View
      style={[
        {
          borderRadius: OVERVIEW_CARD_RADIUS,
          padding: OVERVIEW_CARD_PADDING,
          overflow: 'hidden'
        },
        style
      ]}
    >
      <OverviewBackground address={address || ''} />
      <View style={[flexbox.directionRow, flexbox.alignCenter, { zIndex: 2 }]}>
        {/* The black of the card */}
        {children || <AccountData backgroundBehindColor="#000000" />}
      </View>
    </View>
  )
}

export default React.memo(AccountHeaderCard)
