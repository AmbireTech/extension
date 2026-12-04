import React from 'react'

import { useTranslation } from '@common/config/localization'
import NetworkConnectionList from '@common/modules/privacy-setup/components/NetworkConnectionList'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

/**
 * The network connection, opened from the custom privacy tab. Going back leaves the privacy
 * setup below it in the stack as it was, on the custom tab.
 */
const PrivacyNetworkConnectionScreen = () => {
  const { t } = useTranslation()

  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent withScroll withBackButton title={t('Network connection')}>
        <NetworkConnectionList />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(PrivacyNetworkConnectionScreen)
