import React, { useCallback, useState } from 'react'

import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import { useTranslation } from '@common/config/localization'
import { isHapticsEnabled, setHapticsEnabled } from '@common/services/haptics'
import spacings from '@common/styles/spacings'

const HapticsOption = () => {
  const { t } = useTranslation()
  const [isOn, setIsOn] = useState(isHapticsEnabled)

  const toggle = useCallback((shouldEnable: boolean) => {
    setHapticsEnabled(shouldEnable)
    setIsOn(shouldEnable)
  }, [])

  return (
    <ControlOption
      style={spacings.mbTy}
      title={t('Haptic feedback')}
      description={t('Short vibrations when you confirm, send, or pick something.')}
    >
      <FatToggle isOn={isOn} onToggle={toggle} testID="haptics-setting-toggle" />
    </ControlOption>
  )
}

export default React.memo(HapticsOption)
