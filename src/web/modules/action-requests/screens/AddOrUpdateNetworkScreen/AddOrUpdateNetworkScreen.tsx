import React from 'react'
import { View, ViewStyle } from 'react-native'

import Spinner from '@common/components/Spinner'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useResponsiveActionWindow from '@common/hooks/useResponsiveActionWindow'
import ActionFooter from '@common/modules/action-requests/components/ActionFooter'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import DappSafetyBanners from '@common/modules/action-requests/components/DappSafetyBanners'
import AddChain from '@common/modules/action-requests/components/AddOrUpdateChain/AddChain'
import AlreadyAddedChain from '@common/modules/action-requests/components/AddOrUpdateChain/AlreadyAddedChain'
import UpdateChain from '@common/modules/action-requests/components/AddOrUpdateChain/UpdateChain'
import useAddOrUpdateNetwork from '@common/modules/action-requests/hooks/useAddOrUpdateNetwork'
import spacings, { SPACING_LG } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { TabLayoutContainer, TabLayoutWrapperMainContent } from '@web/components/TabLayoutWrapper'

// The layout's content container is locked to the height of the scroll view, which caps the
// content and clips whatever doesn't fit. Sizing it to its content instead lets the side panel
// scroll through the whole screen.
const GROWING_CONTENT_CONTAINER_STYLE: ViewStyle = {
  height: 'auto',
  flexBasis: 'auto',
  flexShrink: 0
}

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
  const { responsiveSizeMultiplier } = useResponsiveActionWindow({ maxBreakpoints: 2 })
  const { isCompactLayout, isNarrowWebLayout } = useCompactLayout()

  if (view === 'loading') {
    return (
      <View style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyCenter]}>
        <Spinner />
      </View>
    )
  }

  if (view === 'update' && networkAlreadyAdded) {
    return (
      <TabLayoutContainer
        width="full"
        header={<ActionHeader />}
        renderDirectChildren={() => (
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
        )}
      >
        <TabLayoutWrapperMainContent
          style={{
            marginBottom: isNarrowWebLayout ? 0 : SPACING_LG * responsiveSizeMultiplier
          }}
          withScroll={isCompactLayout}
          contentContainerStyle={isNarrowWebLayout ? [spacings.mt0, spacings.pbSm] : undefined}
        >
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
        </TabLayoutWrapperMainContent>
      </TabLayoutContainer>
    )
  }

  if (view === 'alreadyAdded' && networkAlreadyAdded) {
    return (
      <TabLayoutContainer
        width="full"
        header={<ActionHeader />}
        renderDirectChildren={() => (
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
        )}
      >
        <TabLayoutWrapperMainContent
          style={spacings.mbLg}
          withScroll={false}
          contentContainerStyle={isNarrowWebLayout ? [spacings.mt0, spacings.pbSm] : undefined}
        >
          <AlreadyAddedChain
            networkAlreadyAdded={networkAlreadyAdded}
            successStateText={successStateText}
          />
        </TabLayoutWrapperMainContent>
      </TabLayoutContainer>
    )
  }

  return (
    <TabLayoutContainer
      width="full"
      header={<ActionHeader />}
      renderDirectChildren={() => (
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
      )}
    >
      <TabLayoutWrapperMainContent
        style={{
          marginBottom: isNarrowWebLayout ? 0 : SPACING_LG * responsiveSizeMultiplier
        }}
        withScroll={isCompactLayout}
        contentContainerStyle={
          isCompactLayout
            ? [GROWING_CONTENT_CONTAINER_STYLE, spacings.mt0, spacings.pbSm]
            : undefined
        }
      >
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
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(AddOrUpdateNetworkScreen)
