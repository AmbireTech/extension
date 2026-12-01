import React, { useCallback, useContext, useEffect } from 'react'
import { View } from 'react-native'

import ScrollableWrapper from '@common/components/ScrollableWrapper'
import useNavigation from '@common/hooks/useNavigation'
import PrivacySetupContent from '@common/modules/privacy-setup/components/PrivacySetupContent'
import PrivacySetupFooter from '@common/modules/privacy-setup/components/PrivacySetupFooter'
import PrivacyModeTabs from '@common/modules/privacy-setup/components/PrivacyModeTabs'
import usePrivacySetup from '@common/modules/privacy-setup/hooks/usePrivacySetup'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import SettingsPageHeader from '@web/modules/settings/components/SettingsPageHeader'
import { SettingsRoutesContext } from '@web/modules/settings/contexts/SettingsRoutesContext'

/** The same privacy setup as in the first setup, on the right side of the settings */
const OptOutsScreen = () => {
  const { setCurrentSettingsPage } = useContext(SettingsRoutesContext)
  const { navigate } = useNavigation()
  const { privacyMode, selectedTab, setSelectedTab, setMaxPrivacy, isSettingMaxPrivacy } =
    usePrivacySetup()

  useEffect(() => {
    setCurrentSettingsPage('opt-outs')
  }, [setCurrentSettingsPage])

  const goToNetworkConnection = useCallback(
    () => navigate(ROUTES.optOutsNetworkConnection),
    [navigate]
  )

  return (
    <View style={flexbox.flex1}>
      <SettingsPageHeader title="Privacy opt-outs" />
      <PrivacyModeTabs
        selectedTab={selectedTab}
        onTabChange={setSelectedTab}
        style={spacings.mbLg}
      />
      <ScrollableWrapper style={flexbox.flex1} contentContainerStyle={spacings.pb2Xl}>
        <PrivacySetupContent
          selectedTab={selectedTab}
          onNetworkConnectionPress={goToNetworkConnection}
        />
        <View style={spacings.mtLg}>
          <PrivacySetupFooter
            selectedTab={selectedTab}
            privacyMode={privacyMode}
            isSettingMaxPrivacy={isSettingMaxPrivacy}
            setMaxPrivacy={setMaxPrivacy}
          />
        </View>
      </ScrollableWrapper>
    </View>
  )
}

export default OptOutsScreen
