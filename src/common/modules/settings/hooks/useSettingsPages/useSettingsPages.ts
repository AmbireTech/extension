import { useMemo } from 'react'

import useController from '@common/hooks/useController'
import {
  CURRENT_SETTINGS_PLATFORM,
  getPlatformText,
  SETTINGS_MENUS,
  SETTINGS_PAGES,
  SettingsPageGroup
} from '@common/modules/settings/constants/settingsPages'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectHasPasswordSecret = (state: AllControllersMappingType['KeystoreController']) =>
  state.hasPasswordSecret
const selectIsEmailVaultReady = (state: AllControllersMappingType['EmailVaultController']) =>
  state.isReady
const selectHasKeystoreRecovery = (state: AllControllersMappingType['EmailVaultController']) =>
  state.hasKeystoreRecovery

/** Returns the settings links of a menu group for this platform, without the ones hidden for the wallet's current state */
const useSettingsPages = (group: SettingsPageGroup) => {
  const { state: hasPasswordSecret } = useController('KeystoreController', selectHasPasswordSecret)
  const { state: isEmailVaultReady } = useController(
    'EmailVaultController',
    selectIsEmailVaultReady
  )
  const { state: hasKeystoreRecovery } = useController(
    'EmailVaultController',
    selectHasKeystoreRecovery
  )

  return useMemo(() => {
    const visibilityState = { hasPasswordSecret, isEmailVaultReady, hasKeystoreRecovery }

    return SETTINGS_MENUS[CURRENT_SETTINGS_PLATFORM][group]
      .filter((key) => {
        const isVisible = SETTINGS_PAGES[key].isVisible?.[CURRENT_SETTINGS_PLATFORM]

        return !isVisible || isVisible(visibilityState)
      })
      .map((key) => {
        const { label, path, Icon, iconSize, isExternal } = SETTINGS_PAGES[key]

        return { key, label: getPlatformText(label), path, Icon, iconSize, isExternal }
      })
  }, [group, hasPasswordSecret, isEmailVaultReady, hasKeystoreRecovery])
}

export default useSettingsPages
