import React from 'react'
import { View } from 'react-native'

import Spinner from '@common/components/Spinner'
import ActionFooter from '@common/modules/action-requests/components/ActionFooter'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import DappSafetyBanners from '@common/modules/action-requests/components/DappSafetyBanners'
import AddChain from '@common/modules/action-requests/components/AddOrUpdateChain/AddChain'
import AlreadyAddedChain from '@common/modules/action-requests/components/AddOrUpdateChain/AlreadyAddedChain'
import UpdateChain from '@common/modules/action-requests/components/AddOrUpdateChain/UpdateChain'
import useAddOrUpdateNetwork from '@common/modules/action-requests/hooks/useAddOrUpdateNetwork'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

/**
 * This screen is used to add a new network to the wallet. If the network is already in the wallet
 * but disabled, it will be enabled. The configuration usually comes from the dApp, but in the case
 * that it already exists, the dApp configuration is ignored.
 */
const AddOrUpdateNetworkScreen = () => {
  const {
    t,
    userRequest,
    statuses,
    features,
    isCheckingNetwork,
    existingNetwork,
    isActionButtonPressed,
    successStateText,
    areParamsValid,
    networkAlreadyAdded,
    rpcUrls,
    rpcUrlIndex,
    networkDetails,
    handleDenyButtonPress,
    handleCloseOnAlreadyAdded,
    closeButtonText,
    isCloseButtonPressed,
    handleUpdateNetwork,
    handlePrimaryButtonPress,
    handleRetryWithDifferentRpcUrl,
    resolveButtonText,
    updateButtonText,
    isRpcCheckNeeded,
    dappSafetyBanners,
    holdToProceed,
    view
  } = useAddOrUpdateNetwork()

  if (view === 'loading') {
    return (
      <View style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyCenter]}>
        <Spinner />
      </View>
    )
  }

  if (view === 'update' && networkAlreadyAdded) {
    return (
      <MobileLayoutContainer
        header={<ActionHeader />}
        footerStyle={{ ...spacings.ph0, ...spacings.pt0 }}
        footer={
          <ActionFooter
            onReject={handleDenyButtonPress}
            onResolve={handleUpdateNetwork}
            holdToProceed={holdToProceed}
            resolveButtonText={updateButtonText}
            rejectButtonText={t('Reject')}
            resolveDisabled={
              !areParamsValid ||
              statuses.addNetwork === 'LOADING' ||
              statuses.updateNetwork === 'LOADING' ||
              isCheckingNetwork ||
              !!features.find((f) => f.id === 'flagged') ||
              isActionButtonPressed
            }
          />
        }
      >
        <MobileLayoutWrapperMainContent withScroll>
          <DappSafetyBanners banners={dappSafetyBanners} style={spacings.mbLg} />
          <UpdateChain
            handleRetryWithDifferentRpcUrl={handleRetryWithDifferentRpcUrl}
            areParamsValid={areParamsValid}
            features={features}
            isRpcCheckNeeded={isRpcCheckNeeded}
            networkDetails={networkDetails}
            networkAlreadyAdded={networkAlreadyAdded}
            userRequest={userRequest}
            isActionButtonPressed={isActionButtonPressed}
            rpcUrls={rpcUrls}
            rpcUrlIndex={rpcUrlIndex}
          />
        </MobileLayoutWrapperMainContent>
      </MobileLayoutContainer>
    )
  }

  if (view === 'alreadyAdded' && networkAlreadyAdded) {
    return (
      <MobileLayoutContainer
        header={<ActionHeader />}
        footerStyle={{ ...spacings.ph0, ...spacings.pt0 }}
        footer={
          <ActionFooter
            onReject={undefined}
            onResolve={handleCloseOnAlreadyAdded}
            resolveButtonText={closeButtonText}
            rejectButtonText={undefined}
            resolveDisabled={
              isCloseButtonPressed ||
              statuses.addNetwork === 'LOADING' ||
              statuses.updateNetwork === 'LOADING'
            }
          />
        }
      >
        <MobileLayoutWrapperMainContent>
          <AlreadyAddedChain
            networkAlreadyAdded={networkAlreadyAdded}
            successStateText={successStateText}
          />
        </MobileLayoutWrapperMainContent>
      </MobileLayoutContainer>
    )
  }

  return (
    <MobileLayoutContainer
      header={<ActionHeader />}
      footerStyle={{ ...spacings.ph0, ...spacings.pt0 }}
      footer={
        <ActionFooter
          onReject={handleDenyButtonPress}
          onResolve={handlePrimaryButtonPress}
          holdToProceed={holdToProceed}
          resolveButtonText={resolveButtonText}
          resolveDisabled={
            !areParamsValid ||
            statuses.addNetwork === 'LOADING' ||
            statuses.updateNetwork === 'LOADING' ||
            isCheckingNetwork ||
            !!features.find((f) => f.id === 'flagged') ||
            isActionButtonPressed
          }
        />
      }
    >
      <MobileLayoutWrapperMainContent withScroll>
        <DappSafetyBanners banners={dappSafetyBanners} style={spacings.mbLg} />
        <AddChain
          handleRetryWithDifferentRpcUrl={handleRetryWithDifferentRpcUrl}
          areParamsValid={areParamsValid}
          features={features}
          isRpcCheckNeeded={isRpcCheckNeeded}
          networkDetails={networkDetails}
          isActionButtonPressed={isActionButtonPressed}
          rpcUrls={rpcUrls}
          rpcUrlIndex={rpcUrlIndex}
          existingNetwork={existingNetwork}
          userRequest={userRequest}
        />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(AddOrUpdateNetworkScreen)
