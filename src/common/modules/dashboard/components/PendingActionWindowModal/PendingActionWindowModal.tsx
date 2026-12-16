import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import PendingActionWindowIcon from '@common/assets/svg/PendingActionWindowIcon'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import DualChoiceModal from '@common/components/DualChoiceModal'
import useController from '@common/hooks/useController'
import { getUiType } from '@common/utils/uiType'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const isPopup = getUiType().isPopup

const selectRequestWindow = (state: AllControllersMappingType['RequestsController']) =>
  state.requestWindow
const selectCurrentUserRequest = (state: AllControllersMappingType['RequestsController']) =>
  state.currentUserRequest

const PendingActionWindowModal = () => {
  const { ref: sheetRef, close: closeBottomSheet } = useSheetRef()
  const { t } = useTranslation()
  const { state: requestWindow, dispatch: requestsDispatch } = useController(
    'RequestsController',
    selectRequestWindow
  )
  const { state: currentUserRequest } = useController(
    'RequestsController',
    selectCurrentUserRequest
  )
  const onPrimaryButtonPress = useCallback(() => {
    requestsDispatch({
      type: 'method',
      params: {
        method: 'focusRequestWindow',
        args: []
      }
    })
  }, [requestsDispatch])

  const title = useMemo(() => {
    if (!currentUserRequest) return null

    if (currentUserRequest.kind === 'calls') return t('Finish your transaction')
    if (
      currentUserRequest.kind === 'message' ||
      currentUserRequest.kind === 'typedMessage' ||
      currentUserRequest.kind === 'siwe' ||
      currentUserRequest.kind === 'authorization-7702'
    )
      return t('Finish signing the message')
    if (currentUserRequest.kind === 'switchAccount') return t('Finish switching accounts')

    if (currentUserRequest.kind === 'dappConnect') return t('Finish connecting the app')
    if (currentUserRequest.kind === 'walletAddEthereumChain') return t('Finish adding the network')
    if (currentUserRequest.kind === 'walletWatchAsset') return t('Finish adding the token')

    return null
  }, [currentUserRequest, t])

  const description = useMemo(() => {
    if (!currentUserRequest) return null

    if (currentUserRequest.kind === 'calls')
      return t('One or more transactions are waiting for you to sign them in another window.')
    if (
      currentUserRequest.kind === 'message' ||
      currentUserRequest.kind === 'typedMessage' ||
      currentUserRequest.kind === 'siwe' ||
      currentUserRequest.kind === 'authorization-7702'
    )
      return t('A message is waiting for you to sign it in another window.')
    if (currentUserRequest.kind === 'switchAccount')
      return t("You started switching accounts in another window and didn't finish.")

    if (currentUserRequest.kind === 'dappConnect')
      return t('An app is waiting for you to connect to it in another window.')
    if (currentUserRequest.kind === 'walletAddEthereumChain')
      return t("You started adding a network in another window and didn't finish.")
    if (currentUserRequest.kind === 'walletWatchAsset')
      return t("You started adding a token in another window and didn't finish.")

    return null
  }, [currentUserRequest, t])

  if (
    isPopup &&
    requestWindow.windowProps &&
    currentUserRequest &&
    !['benzin', 'unlock'].includes(currentUserRequest.kind) &&
    title &&
    description
  ) {
    return (
      <BottomSheet
        id="import-seed-phrase"
        sheetRef={sheetRef}
        closeBottomSheet={closeBottomSheet}
        style={{ overflow: 'hidden' }}
        type="modal"
        autoOpen
      >
        <DualChoiceModal
          title={title}
          description={description}
          Icon={PendingActionWindowIcon}
          primaryButtonText={t('Open window')}
          onPrimaryButtonPress={onPrimaryButtonPress}
          onCloseIconPress={closeBottomSheet}
        />
      </BottomSheet>
    )
  }

  return null
}

export default React.memo(PendingActionWindowModal)
