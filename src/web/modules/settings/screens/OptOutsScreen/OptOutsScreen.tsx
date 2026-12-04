import React, { useCallback, useContext, useEffect, useRef } from 'react'
import { ScrollView, View } from 'react-native'

import ScrollableWrapper from '@common/components/ScrollableWrapper'
import { ScrollContainerContext } from '@common/contexts/scrollContainerContext'
import useNavigation from '@common/hooks/useNavigation'
import PrivacyModeTabs from '@common/modules/privacy-setup/components/PrivacyModeTabs'
import PrivacySetupContent from '@common/modules/privacy-setup/components/PrivacySetupContent'
import PrivacySetupFooter from '@common/modules/privacy-setup/components/PrivacySetupFooter'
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
  const { selectedTab, setSelectedTab } = usePrivacySetup()
  const scrollRef = useRef<ScrollView>(null)

  useEffect(() => {
    setCurrentSettingsPage('opt-outs')
  }, [setCurrentSettingsPage])

  const goToNetworkConnection = useCallback(
    () => navigate(ROUTES.optOutsNetworkConnection),
    [navigate]
  )

  return (
    <View style={flexbox.flex1}>
      <SettingsPageHeader title="Privacy" />
      <PrivacyModeTabs
        selectedTab={selectedTab}
        onTabChange={setSelectedTab}
        style={spacings.mbLg}
      />
      <ScrollableWrapper
        wrapperRef={scrollRef}
        style={flexbox.flex1}
        contentContainerStyle={spacings.pbLg}
      >
        {/* The settings' own scroll view is off here, so a search result scrolls this one */}
        <ScrollContainerContext.Provider value={scrollRef}>
          <PrivacySetupContent
            selectedTab={selectedTab}
            onNetworkConnectionPress={goToNetworkConnection}
          />
          {/* Custom has nothing to turn on, and here no button to go back */}
          {selectedTab !== 'custom' && (
            <View style={spacings.mtLg}>
              <PrivacySetupFooter selectedTab={selectedTab} />
            </View>
          )}
        </ScrollContainerContext.Provider>
      </ScrollableWrapper>
    </View>
  )
}

export default OptOutsScreen
