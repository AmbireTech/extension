import React, { FC, useCallback } from 'react'

import ScrollableWrapper from '@common/components/ScrollableWrapper'
import { useTranslation } from '@common/config/localization'
import useNavigation from '@common/hooks/useNavigation'
import PrivacySetupContent from '@common/modules/privacy-setup/components/PrivacySetupContent'
import PrivacySetupFooter from '@common/modules/privacy-setup/components/PrivacySetupFooter'
import PrivacyModeTabs from '@common/modules/privacy-setup/components/PrivacyModeTabs'
import usePrivacySetup from '@common/modules/privacy-setup/hooks/usePrivacySetup'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

type Props = {
  /** Opened from Get Started during the first setup, rather than from the settings */
  isOnboarding?: boolean
}

/** The privacy setup, the same from Get Started and from the settings */
const PrivacySetupScreen: FC<Props> = ({ isOnboarding }) => {
  const { t } = useTranslation()
  const { navigate, goBack } = useNavigation()
  const { privacyMode, selectedTab, setSelectedTab, setMaxPrivacy, isSettingMaxPrivacy } =
    usePrivacySetup()

  const goToNetworkConnection = useCallback(
    () =>
      navigate(
        isOnboarding ? ROUTES.privacySetupNetworkConnection : ROUTES.optOutsNetworkConnection
      ),
    [isOnboarding, navigate]
  )

  const footer = (
    <PrivacySetupFooter
      selectedTab={selectedTab}
      privacyMode={privacyMode}
      isSettingMaxPrivacy={isSettingMaxPrivacy}
      setMaxPrivacy={setMaxPrivacy}
      onConfirmCustom={isOnboarding ? goBack : undefined}
      onMaxPrivacyConfirmed={isOnboarding ? goBack : undefined}
    />
  )

  return (
    <MobileLayoutContainer footer={selectedTab === 'custom' && !isOnboarding ? undefined : footer}>
      {/* Not the layout's own scroll, so the tabs stay in view above the content that scrolls */}
      <MobileLayoutWrapperMainContent
        withBackButton
        title={isOnboarding ? t('Set up privacy') : t('Privacy opt-outs')}
      >
        <PrivacyModeTabs
          selectedTab={selectedTab}
          onTabChange={setSelectedTab}
          style={spacings.mbLg}
        />
        <ScrollableWrapper
          style={flexbox.flex1}
          contentContainerStyle={spacings.pbSm}
          showsVerticalScrollIndicator={false}
        >
          <PrivacySetupContent
            selectedTab={selectedTab}
            onNetworkConnectionPress={goToNetworkConnection}
          />
        </ScrollableWrapper>
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(PrivacySetupScreen)
