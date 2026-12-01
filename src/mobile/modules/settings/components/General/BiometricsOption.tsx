import React, { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import DarkThemeIcon from '@common/assets/svg/DarkThemeIcon'
import LightThemeIcon from '@common/assets/svg/LightThemeIcon'
import SystemThemeIcon from '@common/assets/svg/SystemThemeIcon'
import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import useBiometrics from '@common/hooks/useBiometrics'
import useBiometricsAvailability from '@common/hooks/useBiometricsAvailability'
import useController from '@common/hooks/useController'
import useExtraEntropy from '@common/hooks/useExtraEntropy'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import {
  isSettingsItemVisible,
  SETTINGS_ITEMS
} from '@common/modules/settings/constants/settingsItems'
import { getPlatformText } from '@common/modules/settings/constants/settingsPages'

const BiometricsOption = () => {
  const { t } = useTranslation()
  const { selectedThemeType } = useTheme()
  const { saveBiometricsSecret, removeBiometricsSecret } = useBiometrics()
  const { canEnableBiometrics } = useBiometricsAvailability()
  const { getExtraEntropy } = useExtraEntropy()

  const {
    state: { hasBiometricsSecret, hasPasswordSecret, statuses },
    dispatch: keystoreDispatch
  } = useController('KeystoreController')

  if (!isSettingsItemVisible('biometrics', { hasPasswordSecret, canEnableBiometrics })) return null

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    if (statuses.removeSecret === 'SUCCESS') removeBiometricsSecret()
  }, [removeBiometricsSecret, statuses.removeSecret])

  const toggleBiometrics = async () => {
    if (hasBiometricsSecret) {
      keystoreDispatch({
        type: 'method',
        params: {
          method: 'removeSecret',
          args: ['biometrics']
        }
      })
    } else {
      const secret = await saveBiometricsSecret()
      if (!secret) return

      keystoreDispatch({
        type: 'method',
        params: {
          method: 'addSecret',
          args: ['biometrics', secret, getExtraEntropy(), true]
        }
      })
    }
  }

  return (
    <ControlOption
      settingsItemId="biometrics"
      title={t(SETTINGS_ITEMS.biometrics.title)}
      description={t(getPlatformText(SETTINGS_ITEMS.biometrics.description))}
      style={spacings.mbTy}
      renderIcon={
        selectedThemeType === THEME_TYPES.SYSTEM ? (
          <SystemThemeIcon />
        ) : selectedThemeType === THEME_TYPES.DARK ? (
          <DarkThemeIcon />
        ) : (
          <LightThemeIcon />
        )
      }
    >
      <FatToggle isOn={hasBiometricsSecret} onToggle={toggleBiometrics} style={spacings.mr0} />
    </ControlOption>
  )
}

export default React.memo(BiometricsOption)
