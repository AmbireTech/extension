import React, { useCallback } from 'react'

import { useTranslation } from '@common/config/localization'
import useNavigation from '@common/hooks/useNavigation'
import PrivacySetupContent from '@common/modules/privacy-setup/components/PrivacySetupContent'
import PrivacySetupFooter from '@common/modules/privacy-setup/components/PrivacySetupFooter'
import PrivacyModeTabs from '@common/modules/privacy-setup/components/PrivacyModeTabs'
import usePrivacySetup from '@common/modules/privacy-setup/hooks/usePrivacySetup'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import PrivacySetupPanel from '@web/modules/privacy-setup/components/PrivacySetupPanel'

/** The privacy setup of the first setup, opened from Get Started */
const PrivacySetupScreen = () => {
  const { t } = useTranslation()
  const { navigate } = useNavigation()
  const { privacyMode, selectedTab, setSelectedTab, setMaxPrivacy, isSettingMaxPrivacy } =
    usePrivacySetup()

  const goToGetStarted = useCallback(() => navigate(ROUTES.getStarted), [navigate])
  const goToNetworkConnection = useCallback(
    () => navigate(ROUTES.privacySetupNetworkConnection),
    [navigate]
  )

  return (
    <PrivacySetupPanel
      title={t('Set up privacy')}
      onBackPress={goToGetStarted}
      header={
        <PrivacyModeTabs
          selectedTab={selectedTab}
          onTabChange={setSelectedTab}
          style={spacings.mbLg}
        />
      }
      footer={
        <PrivacySetupFooter
          selectedTab={selectedTab}
          privacyMode={privacyMode}
          isSettingMaxPrivacy={isSettingMaxPrivacy}
          setMaxPrivacy={setMaxPrivacy}
          onConfirmCustom={goToGetStarted}
          onMaxPrivacyConfirmed={goToGetStarted}
        />
      }
    >
      <PrivacySetupContent
        selectedTab={selectedTab}
        onNetworkConnectionPress={goToNetworkConnection}
      />
    </PrivacySetupPanel>
  )
}

export default React.memo(PrivacySetupScreen)
