import React, { useCallback, useContext, useEffect } from 'react'
import { View } from 'react-native'

import { PanelBackButton } from '@common/components/Panel/Panel'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import { useTranslation } from '@common/config/localization'
import useNavigation from '@common/hooks/useNavigation'
import NetworkConnectionList from '@common/modules/privacy-setup/components/NetworkConnectionList'
import { PRIVACY_SETUP_TAB_PARAM } from '@common/modules/privacy-setup/hooks/usePrivacySetup'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import SettingsPageHeader from '@web/modules/settings/components/SettingsPageHeader'
import { SettingsRoutesContext } from '@web/modules/settings/contexts/SettingsRoutesContext'

/** The network connection of the privacy settings, opened from the custom privacy tab */
const OptOutsNetworkConnectionScreen = () => {
  const { t } = useTranslation()
  const { setCurrentSettingsPage } = useContext(SettingsRoutesContext)
  const { navigate } = useNavigation()

  useEffect(() => {
    setCurrentSettingsPage('opt-outs')
  }, [setCurrentSettingsPage])

  // Back to the custom tab it was opened from
  const goBack = useCallback(
    () => navigate(`${ROUTES.optOuts}?${PRIVACY_SETUP_TAB_PARAM}=custom`),
    [navigate]
  )

  return (
    <View style={flexbox.flex1}>
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mb]}>
        <PanelBackButton onPress={goBack} style={spacings.mrTy} />
        <SettingsPageHeader title={t('Network connection')} style={spacings.mb0} />
      </View>
      {/* Scrolls on its own, as the settings page doesn't for the privacy opt-outs */}
      <ScrollableWrapper style={flexbox.flex1} contentContainerStyle={spacings.pb2Xl}>
        <NetworkConnectionList />
      </ScrollableWrapper>
    </View>
  )
}

export default React.memo(OptOutsNetworkConnectionScreen)
