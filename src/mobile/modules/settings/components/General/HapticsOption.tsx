import React, { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'

import Alert from '@common/components/Alert'
import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import { useTranslation } from '@common/config/localization'
import {
  isHapticsEnabled,
  isPhoneTouchFeedbackOff,
  setHapticsEnabled
} from '@common/services/haptics'
import spacings from '@common/styles/spacings'

const HapticsOption = () => {
  const { t } = useTranslation()
  const [isOn, setIsOn] = useState(isHapticsEnabled)
  const [isTouchFeedbackOff, setIsTouchFeedbackOff] = useState(false)

  const toggle = useCallback((shouldEnable: boolean) => {
    setHapticsEnabled(shouldEnable)
    setIsOn(shouldEnable)
  }, [])

  // Read again whenever the app comes back, as the user may have turned it on in the phone's settings
  useEffect(() => {
    const checkTouchFeedback = () => {
      isPhoneTouchFeedbackOff()
        .then(setIsTouchFeedbackOff)
        .catch((error) =>
          console.error('Haptics: failed to read the touch feedback setting', error)
        )
    }

    checkTouchFeedback()
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') checkTouchFeedback()
    })

    return () => subscription.remove()
  }, [])

  return (
    <>
      <ControlOption
        style={spacings.mbTy}
        title={t('Haptic feedback')}
        description={t('Short vibrations when you confirm, send, or pick something.')}
      >
        <FatToggle isOn={isOn} onToggle={toggle} testID="haptics-setting-toggle" />
      </ControlOption>
      {isOn && isTouchFeedbackOff && (
        <Alert
          type="warning"
          size="sm"
          style={spacings.mbTy}
          title={t(
            "Touch feedback is turned off in your phone's settings, so you won't feel most of these vibrations. You can turn it on in your phone's sound and vibration settings."
          )}
        />
      )}
    </>
  )
}

export default React.memo(HapticsOption)
