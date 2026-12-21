import { memo, useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Benzin from '@benzin/screens/BenzinScreen/components/Benzin/Benzin'
import {
  CopyButton,
  OpenExplorerButton
} from '@benzin/screens/BenzinScreen/components/Buttons/Buttons'
import useBenzin from '@benzin/screens/BenzinScreen/hooks/useBenzin'
import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import Button from '@common/components/Button'
import HeaderButton, { HEADER_BUTTON_SIZE } from '@common/components/HeaderButton'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import PendingRequests from '@common/modules/action-requests/components/PendingRequests'
import getFeeFooterContainerStyle from '@common/modules/sign-account-op/components/Footer/getFeeFooterContainerStyle'
import { HapticMoment, playHaptic } from '@common/services/haptics'
import spacings, { BUTTONS_ROW_GAP, SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { MobileLayoutContainer } from '@mobile/components/MobileLayoutWrapper'

import type { FinalizedStatusType } from '@benzin/screens/BenzinScreen/interfaces/steps'

// Like the Swap and Transfer progress. Still fetching plays nothing. Not found isn't a failure:
// a transaction stuck without a receipt may still be confirmed later
const HAPTIC_BY_FINALIZED_STATUS: Record<
  NonNullable<FinalizedStatusType>['status'],
  HapticMoment | null
> = {
  fetching: null,
  confirmed: 'success',
  failed: 'error',
  dropped: 'error',
  rejected: 'error',
  'not-found': 'warning'
}

const pendingRequestsTopContent = isMobile ? (
  <PendingRequests
    style={[spacings.mtTy, spacings.mbSm, { borderRadius: BORDER_RADIUS_CARD, borderTopWidth: 1 }]}
  />
) : undefined

const BenzinScreen = () => {
  const { t } = useTranslation()
  const {
    state: { currentUserRequest, visibleUserRequests },
    dispatch: requestsDispatch
  } = useController('RequestsController')
  const { theme } = useTheme()
  const { bottom } = useSafeAreaInsets()

  const userRequest = useMemo(
    () => (currentUserRequest?.kind === 'benzin' ? currentUserRequest : undefined),
    [currentUserRequest]
  )

  const resolveAction = useCallback(() => {
    if (!userRequest) return
    requestsDispatch({
      type: 'method',
      params: {
        method: 'resolveUserRequest',
        args: [{}, userRequest.id as number]
      }
    })
  }, [userRequest, requestsDispatch])

  const extensionAccOp = userRequest?.meta?.submittedAccountOp

  const benzinParams = useMemo(
    () =>
      userRequest
        ? {
            chainId: userRequest.meta.chainId?.toString() ?? null,
            txnId: userRequest.meta.txnId ?? null,
            userOpHash: userRequest.meta.userOpHash ?? null,
            relayerId: null,
            bundler: null
          }
        : undefined,
    [userRequest]
  )

  const state = useBenzin({ onOpenExplorer: () => {}, extensionAccOp, params: benzinParams })
  const finalizedStatus = state?.stepsState.finalizedStatus?.status

  useEffect(() => {
    const moment = finalizedStatus && HAPTIC_BY_FINALIZED_STATUS[finalizedStatus]
    if (moment) playHaptic(moment)
  }, [finalizedStatus])

  const pendingRequests = useMemo(() => {
    if (!visibleUserRequests.length) return []

    return visibleUserRequests.filter(
      (r) =>
        r.kind !== 'benzin' &&
        (r.kind !== 'calls' || (r.signAccountOp.accountOp.signed || []).length === 0)
    )
  }, [visibleUserRequests])

  // The X closes, so the footer has a button only to go on to the next request
  const hasNextRequest = !!pendingRequests.length

  // Drawn in place, not in the sheet's header, so the background picture runs behind it too.
  // Laid out like a sheet's header: the title centered between the X and a slot as wide
  const header = (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        spacings.phSm,
        spacings.mb,
        { minHeight: HEADER_BUTTON_SIZE, columnGap: SPACING_TY }
      ]}
    >
      <View style={{ width: HEADER_BUTTON_SIZE }} />
      <Text fontSize={18} weight="medium" style={[flexbox.flex1, text.center]}>
        {t('Transaction progress')}
      </Text>
      <HeaderButton type="close" onPress={resolveAction} testID="benzin-close-button" />
    </View>
  )

  return (
    <MobileLayoutContainer>
      <Benzin state={state} header={header} topContent={pendingRequestsTopContent}>
        <View style={[getFeeFooterContainerStyle(theme), { paddingBottom: bottom || SPACING_SM }]}>
          <View style={[flexbox.directionRow, flexbox.alignCenter, { columnGap: BUTTONS_ROW_GAP }]}>
            <View style={flexbox.flex1}>
              {!!state?.showCopyBtn && !!state?.handleCopyText && (
                <CopyButton
                  handleCopyText={state.handleCopyText}
                  hasBottomSpacing={hasNextRequest}
                />
              )}
            </View>
            <View style={flexbox.flex1}>
              {!!state?.handleOpenExplorer && (
                <OpenExplorerButton
                  handleOpenExplorer={state.handleOpenExplorer}
                  disableOpenExplorerBtn={state.disableOpenExplorerBtn}
                  hasBottomSpacing={hasNextRequest}
                />
              )}
            </View>
          </View>
          {hasNextRequest && (
            <Button
              onPress={resolveAction}
              size="regular"
              text={t('Proceed to Next Request')}
              hasBottomSpacing={false}
            >
              <ChevronRightIcon color={theme.onAccent} />
            </Button>
          )}
        </View>
      </Benzin>
    </MobileLayoutContainer>
  )
}

export default memo(BenzinScreen)
