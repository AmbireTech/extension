import { useMemo } from 'react'

import type { FeatureFlags } from '@ambire-common/consts/featureFlags'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import { ROUTES } from '@common/modules/router/constants/common'
import type {
  Action,
  DisableConfirmation,
  RequiredBy
} from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption/OptOutControlOption'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectHasSafeAccounts = (state: AllControllersMappingType['AccountsController']) =>
  state.accounts.some((account) => !!account.safeCreation)

const selectHasKeystoreRecovery = (state: AllControllersMappingType['EmailVaultController']) =>
  state.hasKeystoreRecovery

/** What some opt-outs need on top of their toggle, by the flag of the opt-out */
export type OptOutExtras = {
  requiredBy: Partial<Record<keyof FeatureFlags, RequiredBy>>
  action: Partial<Record<keyof FeatureFlags, Action>>
  disableConfirmation: Partial<Record<keyof FeatureFlags, DisableConfirmation>>
}

/**
 * The opt-outs that another one depends on, that can't be changed from the privacy settings, or
 * that ask before they turn off, wherever the opt-outs are listed
 */
const useOptOutExtras = (): OptOutExtras => {
  const { t } = useTranslation()
  const { navigate } = useNavigation()
  // Opting out of Email Vault would leave the recovery secret with Ambire, so email recovery
  // has to be turned off (which deletes it) first, on its own screen
  const { state: hasKeystoreRecovery } = useController(
    'EmailVaultController',
    selectHasKeystoreRecovery
  )
  // Only worth a warning when there are Safe accounts to stop syncing
  const { state: hasSafeAccounts } = useController('AccountsController', selectHasSafeAccounts)

  return useMemo(
    () => ({
      requiredBy: {
        erc4337: { flag: 'gasTank', title: t(SETTINGS_ITEMS.gasTank.title) },
        // Mobile has no Email Vault, so nothing there needs analytics
        ...(!isMobile && {
          ambireAnalytics: { flag: 'emailVault', title: t(SETTINGS_ITEMS.emailVault.title) }
        })
      },
      action: {
        ...(hasKeystoreRecovery && {
          emailVault: {
            text: t('Disable recovery first'),
            onPress: () => navigate(ROUTES.devicePasswordRecovery)
          }
        })
      },
      disableConfirmation: {
        ...(hasSafeAccounts && {
          safeApi: {
            title: t('Stop syncing Safe accounts?'),
            text: t(
              "Your Safe accounts will no longer sync between Ambire on your phone and in your browser. Transactions and messages started by the other owners or in the Safe app won't show up here, and what you sign here won't reach them."
            )
          }
        })
      }
    }),
    [hasKeystoreRecovery, hasSafeAccounts, navigate, t]
  )
}

export default useOptOutExtras
