import React from 'react'
import { useTranslation } from 'react-i18next'

import SettingsMenu from '@common/modules/settings/components/SettingsMenu'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

const NavMenu = () => {
  const { t } = useTranslation()

  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent withScroll title={t('Menu')} withBackButton>
        <SettingsMenu />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(NavMenu)
