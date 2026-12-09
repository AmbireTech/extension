import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import FingerprintIcon from '@common/assets/svg/FingerprintIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import useBiometrics from '@common/hooks/useBiometrics'
import useBiometricsAvailability from '@common/hooks/useBiometricsAvailability'
import useController from '@common/hooks/useController'
import useExtraEntropy from '@common/hooks/useExtraEntropy'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import {
  isSettingsItemVisible,
  SETTINGS_ITEMS
} from '@common/modules/settings/constants/settingsItems'
import { getPlatformText } from '@common/modules/settings/constants/settingsPages'
import BottomSheetPasswordConfirmation from '@web/modules/settings/components/BottomSheetPasswordConfirmation'

const BiometricsOption = () => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { saveBiometricsSecret, removeBiometricsSecret } = useBiometrics()
  const { canEnableBiometrics } = useBiometricsAvailability()
  const { getExtraEntropy } = useExtraEntropy()

  const {
    state: { hasBiometricsSecret, hasPasswordSecret, statuses },
    dispatch: keystoreDispatch
  } = useController('KeystoreController')
  const {
    ref: sheetRefConfirmPassword,
    open: openConfirmPassword,
    close: closeConfirmPassword
  } = useSheetRef()

  const [isBusy, setIsBusy] = useState(false)
  const shouldCleanUpWebAuthnCredential = useRef(false)

  useEffect(() => {
    if (statuses.addSecret === 'SUCCESS') {
      shouldCleanUpWebAuthnCredential.current = false
      setIsBusy(false)
      addToast(t('Biometrics unlock is now enabled.'), { type: 'success' })
    }

    if (statuses.addSecret === 'ERROR') {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      if (shouldCleanUpWebAuthnCredential.current) removeBiometricsSecret()
      shouldCleanUpWebAuthnCredential.current = false
      setIsBusy(false)
    }
  }, [addToast, removeBiometricsSecret, statuses.addSecret, t])

  useEffect(() => {
    if (statuses.removeSecret === 'SUCCESS') {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      removeBiometricsSecret()
      setIsBusy(false)
      addToast(t('Biometrics unlock is now disabled.'), { type: 'success' })
    }

    if (statuses.removeSecret === 'ERROR') {
      setIsBusy(false)
    }
  }, [addToast, removeBiometricsSecret, statuses.removeSecret, t])

  // `canEnableBiometrics` is false while the capability is still being resolved, so by the time
  // anything renders there is nothing left to wait for
  const disabled = useMemo(
    () => isBusy || statuses.addSecret !== 'INITIAL' || statuses.removeSecret !== 'INITIAL',
    [isBusy, statuses.addSecret, statuses.removeSecret]
  )

  const closePasswordConfirmation = useCallback(() => {
    keystoreDispatch({
      type: 'method',
      params: {
        method: 'resetErrorState',
        args: []
      }
    })
    closeConfirmPassword()
  }, [closeConfirmPassword, keystoreDispatch])

  const enableBiometrics = useCallback(async () => {
    closePasswordConfirmation()
    setIsBusy(true)

    const secret = await saveBiometricsSecret()
    if (!secret) {
      setIsBusy(false)
      addToast(t('Biometrics setup was cancelled or failed.'), { type: 'error' })
      return
    }

    shouldCleanUpWebAuthnCredential.current = true
    keystoreDispatch({
      type: 'method',
      params: {
        method: 'addSecret',
        args: ['biometrics', secret, getExtraEntropy(), true]
      }
    })
  }, [
    addToast,
    closePasswordConfirmation,
    getExtraEntropy,
    keystoreDispatch,
    saveBiometricsSecret,
    t
  ])

  const toggleBiometrics = useCallback(() => {
    if (disabled) return

    if (hasBiometricsSecret) {
      setIsBusy(true)
      keystoreDispatch({
        type: 'method',
        params: {
          method: 'removeSecret',
          args: ['biometrics']
        }
      })

      return
    }

    openConfirmPassword()
  }, [disabled, hasBiometricsSecret, keystoreDispatch, openConfirmPassword])

  if (!isSettingsItemVisible('biometrics', { hasPasswordSecret, canEnableBiometrics })) return null

  return (
    <>
      <ControlOption
        settingsItemId="biometrics"
        title={t(SETTINGS_ITEMS.biometrics.title)}
        description={t(getPlatformText(SETTINGS_ITEMS.biometrics.description))}
        style={spacings.mbTy}
        renderIcon={<FingerprintIcon width={24} height={24} />}
      >
        <FatToggle
          isOn={hasBiometricsSecret}
          onToggle={toggleBiometrics}
          style={spacings.mr0}
          disabled={disabled}
        />
      </ControlOption>
      <BottomSheetPasswordConfirmation
        sheetRef={sheetRefConfirmPassword}
        closeBottomSheet={closePasswordConfirmation}
        text={t('Please enter your extension password to enable biometrics unlock.')}
        onPasswordConfirmed={enableBiometrics}
      />
    </>
  )
}

export default React.memo(BiometricsOption)
