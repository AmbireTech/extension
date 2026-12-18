import React, { ComponentProps } from 'react'
import { View } from 'react-native'

import { isMobile, isWeb } from '@common/config/env'
import { AllControllersMappingType } from '@common/constants/controllersMapping'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import PendingRequests from '@common/modules/action-requests/components/PendingRequests'
import AccountSelect from '@common/modules/header/components/AccountSelect'
import Header from '@common/modules/header/components/Header'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const selectVisibleUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.visibleUserRequests

type Props = {
  /** Lets the user switch the selected account from the header */
  accountSelectProps?: ComponentProps<typeof AccountSelect>
}

const ActionHeader = ({ accountSelectProps }: Props) => {
  const { theme } = useTheme()
  const { isNarrowWebLayout } = useCompactLayout()
  // In a narrow view the header is inset like the content below it, so all edge spacings are equal
  const webMarginHorizontal = isNarrowWebLayout ? spacings.mhSm : spacings.mhMi
  const { state: visibleUserRequests } = useController(
    'RequestsController',
    selectVisibleUserRequests
  )
  return (
    // Like on mobile, the bottom spacing matches the side one, so screens add no top spacing
    <View style={isNarrowWebLayout && spacings.mbSm}>
      <View
        style={[
          flexbox.directionRow,
          flexbox.justifySpaceBetween,
          flexbox.alignCenter,
          isWeb && webMarginHorizontal,
          isWeb && (isNarrowWebLayout ? spacings.mtSm : spacings.mtMi),
          isMobile ? spacings.phSm : spacings.ph,
          {
            // The request header card: 13 in from the edges of the 38 request sheet (38 - 13)
            borderRadius: 25,
            height: isMobile && visibleUserRequests.length < 2 ? 56 : 68,
            backgroundColor: theme.secondaryBackground,
            borderBottomWidth: isMobile ? 0 : 1,
            borderBottomColor: theme.neutral400
          }
        ]}
      >
        {accountSelectProps ? (
          <AccountSelect {...accountSelectProps} />
        ) : (
          <Header.AccountDataDetailed />
        )}
      </View>
      <PendingRequests style={[isWeb && webMarginHorizontal]} />
    </View>
  )
}

export default React.memo(ActionHeader)
