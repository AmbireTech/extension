import React from 'react'

import AvatarTypeControlOption from '@common/modules/settings/components/General/AvatarTypeControlOption'
import BorrowedFundsControlOption from '@common/modules/settings/components/General/BorrowedFundsControlOption'
import NameServicesControlOption from '@common/modules/settings/components/General/NameServicesControlOption'
import ThemeControlOption from '@common/modules/settings/components/General/ThemeControlOption'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'
import BiometricsOption from '@mobile/modules/settings/components/General/BiometricsOption'
import HapticsOption from '@mobile/modules/settings/components/General/HapticsOption'

const GeneralSettingsScreen = () => {
  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent withScroll withBackButton title="General">
        <BiometricsOption />
        <ThemeControlOption />
        <AvatarTypeControlOption />
        <NameServicesControlOption />
        <BorrowedFundsControlOption />
        <HapticsOption />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default GeneralSettingsScreen
