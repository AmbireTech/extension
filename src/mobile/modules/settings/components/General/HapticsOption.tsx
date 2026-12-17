import React, { useCallback, useEffect, useState } from 'react'
import { AppState, View } from 'react-native'

import Alert from '@common/components/Alert'
import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import {
  isHapticsEnabled,
  isPhoneTouchFeedbackOff,
  setHapticsEnabled
} from '@common/services/haptics'
import spacings, { SPACING } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getConcentricRadius } from '@common/styles/utils/common'

const HapticsOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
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

  // The warning sits inside the same card as the toggle it is about
  return (
    <View
      style={[
        spacings.mbTy,
        { borderRadius: BORDER_RADIUS_CARD, backgroundColor: theme.secondaryBackground }
      ]}
    >
      <ControlOption
        title={t('Haptic feedback')}
        description={t('Short vibrations when you confirm, send, or pick something.')}
      >
        <FatToggle isOn={isOn} onToggle={toggle} testID="haptics-setting-toggle" />
      </ControlOption>
      {isOn && isTouchFeedbackOff && (
        <Alert
          type="warning"
          size="sm"
          style={{
            ...spacings.mh,
            ...spacings.mb,
            borderRadius: getConcentricRadius(BORDER_RADIUS_CARD, SPACING)
          }}
          title={t(
            "Vibration for touches is turned off in your phone's settings, so you won't feel these vibrations. You can turn it on in your phone's vibration settings."
          )}
        />
      )}
    </View>
  )
}

export default React.memo(HapticsOption)
