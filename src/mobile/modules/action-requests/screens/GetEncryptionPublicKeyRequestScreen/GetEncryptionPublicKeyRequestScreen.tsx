import React from 'react'
import { View } from 'react-native'

import Alert from '@common/components/Alert'
import RequestingDappInfo from '@common/components/RequestingDappInfo'
import ActionFooter from '@common/modules/action-requests/components/ActionFooter'
import { REQUEST_FOOTER_LAYOUT_STYLE } from '@common/modules/sign-account-op/components/Footer/getFeeFooterContainerStyle'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import DappSafetyBanners from '@common/modules/action-requests/components/DappSafetyBanners'
import useGetEncryptionPublicKeyRequest from '@common/modules/action-requests/hooks/useGetEncryptionPublicKeyRequest'
import spacings from '@common/styles/spacings'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

const GetEncryptionPublicKeyRequestScreen = () => {
  const {
    t,
    name,
    icon,
    errorNode,
    actionFooterResolveNode,
    isDisabled,
    handleAccept,
    handleDeny,
    dappSafetyBanners,
    holdToProceed
  } = useGetEncryptionPublicKeyRequest()

  return (
    <MobileLayoutContainer
      header={<ActionHeader />}
      footerStyle={REQUEST_FOOTER_LAYOUT_STYLE}
      footer={
        <ActionFooter
          onReject={handleDeny}
          onResolve={handleAccept}
          holdToProceed={holdToProceed}
          resolveButtonText={t('Provide')}
          resolveDisabled={isDisabled}
          resolveNode={actionFooterResolveNode}
        />
      }
    >
      <MobileLayoutWrapperMainContent>
        <RequestingDappInfo
          name={name}
          icon={icon}
          intentText={t('wants to get your public encryption key')}
        />
        <DappSafetyBanners banners={dappSafetyBanners} style={spacings.mtLg} />

        <View style={spacings.mtLg}>
          {errorNode || (
            <Alert
              title={t('This app will be able to compose encrypted messages to you.')}
              type="info"
            />
          )}
        </View>
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(GetEncryptionPublicKeyRequestScreen)
