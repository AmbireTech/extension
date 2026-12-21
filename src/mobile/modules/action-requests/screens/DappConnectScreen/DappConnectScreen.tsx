import React, { useEffect, useMemo } from 'react'
import { View } from 'react-native'

import HoldToProceedButton from '@common/components/HoldToProceedButton'
import useTheme from '@common/hooks/useTheme'
import ActionFooter from '@common/modules/action-requests/components/ActionFooter'
import { REQUEST_FOOTER_LAYOUT_STYLE } from '@common/modules/sign-account-op/components/Footer/getFeeFooterContainerStyle'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import DAppConnectBody from '@common/modules/action-requests/components/DAppConnect/DAppConnectBody'
import DAppConnectHeader from '@common/modules/action-requests/components/DAppConnect/DAppConnectHeader'
import getStyles from '@common/modules/action-requests/components/DAppConnect/styles'
import useDappConnect from '@common/modules/action-requests/hooks/useDappConnect'
import { playHaptic } from '@common/services/haptics'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

// Screen for dApps authorization to connect to extension - will be triggered on dApp connect request
const DappConnectScreen = () => {
  const {
    t,
    dappToConnect,
    websiteContentUpdate,
    isAuthorizing,
    handleDenyButtonPress,
    handleAuthorizeButtonPress,
    shouldHoldToProceed,
    resolveButtonText,
    isTrustedByUser,
    canBeTrustedByUser,
    isScamCheckerEnabled,
    handleEnableScamChecker,
    toggleTrust,
    impersonation
  } = useDappConnect()
  const { styles } = useTheme(getStyles)
  const accountSelectProps = useMemo(
    () => ({ dappToConnect: dappToConnect || undefined }),
    [dappToConnect]
  )

  // Once the scam check flags the site, which can land after the screen opens
  const isBlacklisted = isScamCheckerEnabled && dappToConnect?.blacklisted === 'BLACKLISTED'
  useEffect(() => {
    if (isBlacklisted) playHaptic('warning')
  }, [isBlacklisted])

  return (
    <MobileLayoutContainer
      withHorizontalPadding
      header={<ActionHeader accountSelectProps={accountSelectProps} />}
      footerStyle={REQUEST_FOOTER_LAYOUT_STYLE}
      footer={
        <ActionFooter
          onReject={handleDenyButtonPress}
          withRejectOptions
          rejectOptionsTitle={t('Cancel connection')}
          rejectOptionText={t('Cancel this connection')}
          onResolve={!shouldHoldToProceed ? handleAuthorizeButtonPress : () => {}}
          resolveNode={
            shouldHoldToProceed ? (
              <HoldToProceedButton
                testID="dapp-connect-button"
                onHoldComplete={handleAuthorizeButtonPress}
                holdDuration={1600}
                text={resolveButtonText}
                buttonType={
                  !!dappToConnect && dappToConnect.blacklisted === 'BLACKLISTED'
                    ? 'dangerFilled'
                    : 'primary'
                }
              />
            ) : undefined
          }
          resolveButtonText={!shouldHoldToProceed ? resolveButtonText : undefined}
          resolveDisabled={
            !shouldHoldToProceed
              ? isAuthorizing || (!!dappToConnect && dappToConnect.blacklisted === 'LOADING')
              : undefined
          }
          resolveType={!shouldHoldToProceed ? 'primary' : undefined}
          rejectButtonText={t('Deny')}
          resolveButtonTestID={!shouldHoldToProceed ? 'dapp-connect-button' : undefined}
        />
      }
    >
      {!!dappToConnect && (
        // Scrolls on short screens, so the whole body can be seen
        <MobileLayoutWrapperMainContent withScroll withHorizontalPadding={false}>
          <View style={styles.content}>
            <DAppConnectHeader
              id={dappToConnect.id}
              icon={dappToConnect.icon!}
              securityCheck={dappToConnect.blacklisted}
              isTrustedByUser={isTrustedByUser}
              isScamCheckerEnabled={isScamCheckerEnabled}
              isInAppCatalog={!dappToConnect.isCustom}
              isImpersonating={!!impersonation}
            />
            <DAppConnectBody
              id={dappToConnect.id}
              securityCheck={dappToConnect.blacklisted}
              isTrustedByUser={isTrustedByUser}
              canBeTrustedByUser={canBeTrustedByUser}
              onToggleTrust={toggleTrust}
              onEnableScamChecker={handleEnableScamChecker}
              isScamCheckerEnabled={isScamCheckerEnabled}
              websiteContentUpdate={websiteContentUpdate}
              isInAppCatalog={!dappToConnect.isCustom}
              impersonation={impersonation}
            />
          </View>
        </MobileLayoutWrapperMainContent>
      )}
    </MobileLayoutContainer>
  )
}

export default DappConnectScreen
