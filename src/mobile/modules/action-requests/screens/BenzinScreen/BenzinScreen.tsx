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
import { isMobile } from '@common/config/env'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import PendingRequests from '@common/modules/action-requests/components/PendingRequests'
import { HapticMoment, playHaptic } from '@common/services/haptics'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import common, { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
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
    style={[common.borderRadiusPrimary, spacings.mtTy, spacings.mbSm, { borderTopWidth: 1 }]}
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

  return (
    <MobileLayoutContainer>
      <Benzin state={state} topContent={pendingRequestsTopContent}>
        <View
          style={[
            spacings.phSm,
            spacings.ptSm,
            {
              borderTopWidth: 1,
              borderTopColor: theme.primaryBorder,
              backgroundColor: hexToRgba(theme.primaryBackground, 0.75),
              paddingBottom: bottom || SPACING_SM
            }
          ]}
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter, { columnGap: SPACING_SM }]}>
            <View style={flexbox.flex1}>
              {!!state?.showCopyBtn && !!state?.handleCopyText && (
                <CopyButton handleCopyText={state.handleCopyText} />
              )}
            </View>
            <View style={flexbox.flex1}>
              {!!state?.handleOpenExplorer && (
                <OpenExplorerButton
                  handleOpenExplorer={state.handleOpenExplorer}
                  disableOpenExplorerBtn={state.disableOpenExplorerBtn}
                />
              )}
            </View>
          </View>
          <Button
            onPress={resolveAction}
            size="regular"
            text={pendingRequests.length ? t('Proceed to Next Request') : t('Close')}
          >
            {!!pendingRequests.length && (
              <View style={spacings.pl}>
                <ChevronRightIcon color={theme.onAccent} />
              </View>
            )}
          </Button>
        </View>
      </Benzin>
    </MobileLayoutContainer>
  )
}

export default memo(BenzinScreen)
