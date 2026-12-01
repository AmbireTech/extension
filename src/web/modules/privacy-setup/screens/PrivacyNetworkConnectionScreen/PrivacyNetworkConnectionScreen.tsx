import React, { useCallback } from 'react'

import { useTranslation } from '@common/config/localization'
import useNavigation from '@common/hooks/useNavigation'
import NetworkConnectionList from '@common/modules/privacy-setup/components/NetworkConnectionList'
import { PRIVACY_SETUP_TAB_PARAM } from '@common/modules/privacy-setup/hooks/usePrivacySetup'
import { ROUTES } from '@common/modules/router/constants/common'
import PrivacySetupPanel from '@web/modules/privacy-setup/components/PrivacySetupPanel'

/** The network connection of the first setup, opened from the custom privacy tab */
const PrivacyNetworkConnectionScreen = () => {
  const { t } = useTranslation()
  const { navigate } = useNavigation()

  // Back to the custom tab it was opened from
  const goBack = useCallback(
    () => navigate(`${ROUTES.privacySetup}?${PRIVACY_SETUP_TAB_PARAM}=custom`),
    [navigate]
  )

  return (
    <PrivacySetupPanel title={t('Network connection')} onBackPress={goBack}>
      <NetworkConnectionList />
    </PrivacySetupPanel>
  )
}

export default React.memo(PrivacyNetworkConnectionScreen)
