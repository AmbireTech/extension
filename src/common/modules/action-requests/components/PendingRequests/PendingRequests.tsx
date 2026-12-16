import React, { Suspense, useCallback, useMemo, useState } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import { getAccountOpNonce } from '@ambire-common/libs/accountOp/accountOp'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'

import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import ClockIcon from '@common/assets/svg/ClockIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import ManifestFallbackIcon from '@common/assets/svg/ManifestFallbackIcon'
import SafeIcon from '@common/assets/svg/SafeIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import HoverablePressable from '@common/components/HoverablePressable'
import ManifestImage from '@common/components/ManifestImage'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import useTheme from '@common/hooks/useTheme'
import CompactHumanizedCalls from '@common/modules/sign-account-op/components/CompactHumanizedCalls/lazyCompactHumanizedCalls'
import spacings from '@common/styles/spacings'
import text from '@common/styles/utils/text'

import CompactMessagePreview from './lazyCompactMessagePreview'
import {
  getIsAmbireWalletRequest,
  getIsSafeRequest,
  getRequestChainId,
  getRequestDappInfo,
  getRequestDescription,
  getRequestNetworkLabel,
  getRequestTitle,
  getUniquePreviewRequestsByIcon
} from './requestInfo'
import getStyles from './styles'

import type { Account, AccountStates } from '@ambire-common/interfaces/account'
import type { Network } from '@ambire-common/interfaces/network'
import type { UserRequest } from '@ambire-common/interfaces/userRequest'
import type { IrMessage } from '@ambire-common/libs/humanizer/interfaces'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'
const SET_CURRENT_REQUEST_PARAMS = {
  skipFocus: true
}

const selectCurrentUserRequest = (state: AllControllersMappingType['RequestsController']) =>
  state.currentUserRequest

const selectVisibleUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.visibleUserRequests

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts

const selectAccountStates = (state: AllControllersMappingType['AccountsController']) =>
  state.accountStates

const selectHumanizedMessage = (state: AllControllersMappingType['SignMessageController']) =>
  state.humanizedMessage

/** Whether the request came from an app, so its icon is the app's own */
const getIsDappRequest = (request: UserRequest) =>
  !getIsSafeRequest(request) && !getIsAmbireWalletRequest(request)

const RequestIcon = React.memo(function RequestIcon({
  request,
  size
}: {
  request: UserRequest
  size: number
}) {
  const { t } = useTranslation()
  const { icon } = useMemo(() => getRequestDappInfo(request, t), [request, t])

  if (getIsSafeRequest(request)) return <SafeIcon width={size} height={size} />

  if (getIsAmbireWalletRequest(request)) {
    return <AmbireLogoWithBackgroundAndLogotype width={size} withText={false} />
  }

  return (
    <ManifestImage
      uri={icon}
      size={size}
      isRound
      fallback={() => <ManifestFallbackIcon width={size} height={size} />}
    />
  )
})

const RequestCard = React.memo(function RequestCard({
  request,
  networks,
  accounts,
  accountStates,
  onOpen,
  shouldRenderHumanization,
  humanizedMessage,
  isLast
}: {
  request: UserRequest
  networks: Network[]
  accounts: Account[]
  accountStates: AccountStates
  onOpen: (requestId: UserRequest['id']) => void
  shouldRenderHumanization: boolean
  humanizedMessage?: IrMessage
  isLast: boolean
}) {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const isDappIconHidden = useIsDappIconHidden()
  // An app's icon is left out, see `useIsDappIconHidden`
  const isRequestIconShown = !isDappIconHidden || !getIsDappRequest(request)
  const { title, description, networkLabel, requestChainId } = useMemo(() => {
    return {
      title: getRequestTitle(request, t),
      description: getRequestDescription(request, t),
      networkLabel: getRequestNetworkLabel(request, networks, t),
      requestChainId: getRequestChainId(request)
    }
  }, [networks, request, t])
  const account = accounts.find(
    // requests like dappConnect aren't bound to an account and have no accountAddr
    ({ addr }) => addr.toLowerCase() === request.meta.accountAddr?.toLowerCase()
  )
  const accountState = accountStates[account?.addr || '']?.[requestChainId || '']
  // a Safe can't sign or send anything on a network it isn't active on yet, so the request waits
  // for the activation request to be confirmed before it can be opened
  const isWaitingForSafeActivation =
    !!account?.safeCreation &&
    !accountState?.isDeployed &&
    (request.kind === 'calls' ||
      request.kind === 'siwe' ||
      request.kind === 'message' ||
      request.kind === 'typedMessage') &&
    !request.meta.isSafeDeploy
  const safeNonce =
    !!account?.safeCreation && request.kind === 'calls'
      ? getAccountOpNonce(request.signAccountOp.accountOp)
      : null
  const handleOpen = useCallback(() => onOpen(request.id), [onOpen, request.id])

  return (
    <View style={[styles.card, isLast && spacings.mb0]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          {isRequestIconShown && (
            <View style={styles.cardIcon}>
              <RequestIcon request={request} size={24} />
            </View>
          )}
          <Text weight="semiBold" fontSize={16} style={styles.cardTitle}>
            {title}
          </Text>
        </View>
        {isWaitingForSafeActivation ? (
          <View style={styles.waitingPill}>
            <ClockIcon width={12} height={12} color={theme.warningText} />
            <Text fontSize={12} weight="medium" color={theme.warningText} style={spacings.mlMi}>
              {t('Waiting')}
            </Text>
          </View>
        ) : (
          <HoverablePressable
            onPress={handleOpen}
            style={styles.openButton}
            accessibilityRole="button"
            accessibilityLabel={t('Open {{requestTitle}}', { requestTitle: title })}
          >
            <Text appearance="linkText" weight="medium">
              {t('Open')}
            </Text>
          </HoverablePressable>
        )}
      </View>
      <Text appearance="secondaryText" fontSize={14} style={styles.cardDescription}>
        {description}
      </Text>
      {shouldRenderHumanization &&
      request.kind === 'calls' &&
      request.signAccountOp.humanization?.length ? (
        <Suspense fallback={null}>
          <View style={styles.cardHumanization}>
            <CompactHumanizedCalls
              humanization={request.signAccountOp.humanization}
              chainId={request.signAccountOp.accountOp.chainId}
            />
          </View>
        </Suspense>
      ) : null}
      {shouldRenderHumanization &&
      (request.kind === 'message' || request.kind === 'typedMessage') ? (
        <Suspense fallback={null}>
          <CompactMessagePreview
            request={request}
            humanizedMessage={humanizedMessage}
            style={styles.cardHumanization}
          />
        </Suspense>
      ) : null}
      <View style={styles.cardNetwork}>
        <Text fontSize={isMobile ? 12 : 14} appearance="secondaryText">
          {t('On')}
        </Text>
        {!!requestChainId && (
          <NetworkIcon id={requestChainId} name={networkLabel} size={18} style={spacings.mhMi} />
        )}
        <Text
          fontSize={isMobile ? 12 : 14}
          appearance="secondaryText"
          style={!requestChainId ? spacings.mlMi : undefined}
        >
          {networkLabel}
        </Text>
        {safeNonce !== null && (
          <Text fontSize={isMobile ? 12 : 14} appearance="secondaryText" style={spacings.mlSm}>
            {t('Nonce: #{{nonce}}', { nonce: safeNonce.toString() })}
          </Text>
        )}
      </View>
      {isWaitingForSafeActivation && (
        <View style={styles.waitingNote}>
          <InfoIcon width={16} height={16} color={theme.warningText} />
          <Text
            fontSize={isMobile ? 12 : 14}
            color={theme.warningText}
            style={[spacings.mlMi, styles.waitingNoteText]}
          >
            {t('Opens once your Safe account is active on {{network}}.', {
              network: networkLabel
            })}
          </Text>
        </View>
      )}
    </View>
  )
})

type Props = {
  style?: StyleProp<ViewStyle>
}

const PendingRequests = ({ style }: Props) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)
  const { isCompactLayout } = useCompactLayout()
  const [shouldRenderHumanization, setShouldRenderHumanization] = useState(false)
  const { ref: sheetRef, open: openBottomSheet, close: closeBottomSheet } = useSheetRef()
  const { state: currentUserRequest, dispatch: requestsDispatch } = useController(
    'RequestsController',
    selectCurrentUserRequest
  )
  const { state: visibleUserRequests } = useController(
    'RequestsController',
    selectVisibleUserRequests
  )
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const { state: accountStates } = useController('AccountsController', selectAccountStates)
  const { state: humanizedMessage } = useController('SignMessageController', selectHumanizedMessage)
  const otherRequests = useMemo(() => {
    if (!currentUserRequest) return []
    if (!visibleUserRequests.some(({ id }) => id === currentUserRequest.id)) return []

    return visibleUserRequests.filter(({ id }) => id !== currentUserRequest.id)
  }, [currentUserRequest, visibleUserRequests])
  const isDappIconHidden = useIsDappIconHidden()
  const previewRequests = useMemo(() => {
    if (!currentUserRequest) return []

    // The icons of apps are left out, see `useIsDappIconHidden`. Safe and Ambire ones stay
    const requestsWithShownIcon = isDappIconHidden
      ? visibleUserRequests.filter((request) => !getIsDappRequest(request))
      : visibleUserRequests

    return getUniquePreviewRequestsByIcon(requestsWithShownIcon)
  }, [currentUserRequest, visibleUserRequests, isDappIconHidden])
  const handleClose = useCallback(() => closeBottomSheet(), [closeBottomSheet])
  const handleSheetOpen = useCallback(() => setShouldRenderHumanization(true), [])
  const handleSheetClosed = useCallback(() => setShouldRenderHumanization(false), [])
  const openRequest = useCallback(
    (requestId: UserRequest['id']) => {
      closeBottomSheet()
      if (requestId === currentUserRequest?.id) return

      requestsDispatch({
        type: 'method',
        params: {
          method: 'setCurrentUserRequestById',
          args: [requestId, SET_CURRENT_REQUEST_PARAMS]
        }
      })
    },
    [closeBottomSheet, currentUserRequest?.id, requestsDispatch]
  )
  const handleSummaryPress = useCallback(() => openBottomSheet(), [openBottomSheet])
  const sheetHeader = useMemo(
    () => (
      // Centered title on mobile, and a back arrow with the title next to it on web
      <View style={styles.sheetHeader}>
        <ModalHeader
          title={t('Pending requests')}
          handleClose={handleClose}
          style={spacings.mbMi}
        />
        <Text appearance="secondaryText" style={isMobile ? text.center : undefined}>
          {t('Open any request to review it.')}
        </Text>
      </View>
    ),
    [handleClose, styles.sheetHeader, t]
  )
  const previewIcons = useMemo(
    () =>
      !!previewRequests.length && (
        <View style={styles.iconStack}>
          {previewRequests.map((request, index) => (
            <View
              key={String(request.id)}
              style={[styles.summaryIcon, index > 0 && { marginLeft: -12, zIndex: index }]}
            >
              <RequestIcon request={request} size={22} />
            </View>
          ))}
        </View>
      ),
    [previewRequests, styles.iconStack, styles.summaryIcon]
  )

  if (!currentUserRequest || !otherRequests.length) return null

  const requestCountText =
    otherRequests.length === 1
      ? t('1 more pending request')
      : t('{{count}} more pending requests', { count: otherRequests.length })
  const actionText = t('See all')

  return (
    <>
      <View style={[styles.summary, style]}>
        <View style={styles.summaryContent}>
          {previewIcons}
          <Text fontSize={14} weight="medium">
            {requestCountText}
          </Text>
          <HoverablePressable
            onPress={handleSummaryPress}
            hitSlop={12}
            style={spacings.mlSm}
            accessibilityRole="button"
            accessibilityLabel={`${requestCountText}. ${actionText}`}
          >
            <Text appearance="linkText" underline fontSize={14} weight="medium">
              {actionText}
            </Text>
          </HoverablePressable>
        </View>
      </View>
      <BottomSheet
        id="pending-requests"
        sheetRef={sheetRef}
        closeBottomSheet={closeBottomSheet}
        onOpen={handleSheetOpen}
        onClosed={handleSheetClosed}
        type={isCompactLayout ? 'bottom-sheet' : 'modal'}
        backgroundColor="secondaryBackground"
        HeaderComponent={sheetHeader}
      >
        {visibleUserRequests.map((request, index) => (
          <RequestCard
            key={String(request.id)}
            request={request}
            networks={networks}
            accounts={accounts}
            accountStates={accountStates}
            onOpen={openRequest}
            shouldRenderHumanization={shouldRenderHumanization}
            humanizedMessage={humanizedMessage}
            isLast={index === visibleUserRequests.length - 1}
          />
        ))}
      </BottomSheet>
    </>
  )
}

export default React.memo(PendingRequests)
