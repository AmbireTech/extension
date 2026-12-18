import React, { ComponentProps } from 'react'
import { View } from 'react-native'

import { isMobile, isWeb } from '@common/config/env'
import { AllControllersMappingType } from '@common/constants/controllersMapping'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import PendingRequests from '@common/modules/action-requests/components/PendingRequests'
import AccountHeaderCard from '@common/modules/dashboard/components/AccountHeaderCard'
import AccountSelect from '@common/modules/header/components/AccountSelect'
import Header from '@common/modules/header/components/Header'
import spacings, { SCREEN_MARGIN } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const selectVisibleUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.visibleUserRequests

type Props = {
  /** Lets the user switch the selected account from the header */
  accountSelectProps?: ComponentProps<typeof AccountSelect>
}

// On the content's edge
const WEB_HEADER_EDGE_STYLE = { marginHorizontal: SCREEN_MARGIN }

const ActionHeader = ({ accountSelectProps }: Props) => {
  const { theme } = useTheme()
  const { isNarrowWebLayout } = useCompactLayout()
  const { state: visibleUserRequests } = useController(
    'RequestsController',
    selectVisibleUserRequests
  )
  return (
    // Like on mobile, the bottom spacing matches the side one, so screens add no top spacing
    <View style={isNarrowWebLayout && spacings.mbSm}>
      {isMobile ? (
        <View
          style={[
            flexbox.directionRow,
            flexbox.justifySpaceBetween,
            flexbox.alignCenter,
            spacings.phSm,
            {
              // The request header card: 13 in from the edges of the 38 request sheet (38 - 13)
              borderRadius: 25,
              height: visibleUserRequests.length < 2 ? 56 : 68,
              backgroundColor: theme.secondaryBackground
            }
          ]}
        >
          {accountSelectProps ? (
            <AccountSelect {...accountSelectProps} />
          ) : (
            <Header.AccountDataDetailed />
          )}
        </View>
      ) : (
        // The dashboard's collapsed header, so the account looks the same on every screen
        <AccountHeaderCard style={[WEB_HEADER_EDGE_STYLE, spacings.mtSm]}>
          {!!accountSelectProps && <AccountSelect {...accountSelectProps} />}
        </AccountHeaderCard>
      )}
      <PendingRequests style={isWeb && WEB_HEADER_EDGE_STYLE} />
    </View>
  )
}

export default React.memo(ActionHeader)
