import React, { useMemo } from 'react'
import { View } from 'react-native'

import EmailVaultIcon from '@common/assets/svg/EmailVaultIcon'
import EnsIcon from '@common/assets/svg/EnsIcon'
import GasTankIcon from '@common/assets/svg/GasTankIcon'
import LedgerLetterIcon from '@common/assets/svg/LedgerLetterIcon'
import LightningIcon from '@common/assets/svg/LightningIcon'
import SafeIconGray from '@common/assets/svg/SafeIconGray'
import TrendingIcon from '@common/assets/svg/TrendingIcon'
import { isMobile, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { ROUTES } from '@common/modules/router/constants/common'
import CrashAnalyticsControlOption from '@common/modules/settings/components/General/CrashAnalyticsControlOption'
import AmbireApiOptions from '@common/modules/settings/components/PrivacyOptOuts/AmbireApiOptions'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import SwapProviderControlOption from '@common/modules/settings/components/PrivacyOptOuts/SwapProviderControlOption'
import spacings from '@common/styles/spacings'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const selectHasSafeAccounts = (state: AllControllersMappingType['AccountsController']) =>
  state.accounts.some((account) => !!account.safeCreation)

const selectHasKeystoreRecovery = (state: AllControllersMappingType['EmailVaultController']) =>
  state.hasKeystoreRecovery

const PrivacyOptOutsList = () => {
  const { theme } = useTheme()
  const { t } = useTranslation()
  const { navigate } = useNavigation()
  const erc4337RequiredBy = useMemo(
    () => ({ flag: 'gasTank' as const, title: t(SETTINGS_ITEMS.gasTank.title) }),
    [t]
  )
  const ambireAnalyticsRequiredBy = useMemo(
    () => ({ flag: 'emailVault' as const, title: t(SETTINGS_ITEMS.emailVault.title) }),
    [t]
  )
  // Opting out of Email Vault would leave the recovery secret with Ambire, so email recovery
  // has to be turned off (which deletes it) first, on its own screen
  const { state: hasKeystoreRecovery } = useController(
    'EmailVaultController',
    selectHasKeystoreRecovery
  )
  // Only worth a warning when there are Safe accounts to stop syncing
  const { state: hasSafeAccounts } = useController('AccountsController', selectHasSafeAccounts)
  const safeApiDisableConfirmation = useMemo(
    () =>
      hasSafeAccounts
        ? {
            title: t('Stop syncing Safe accounts?'),
            text: t(
              "Your Safe accounts will no longer sync between Ambire on your phone and in your browser. Transactions and messages started by the other owners or in the Safe app won't show up here, and what you sign here won't reach them."
            )
          }
        : undefined,
    [hasSafeAccounts, t]
  )
  const emailVaultAction = useMemo(
    () =>
      hasKeystoreRecovery
        ? {
            text: t('Disable recovery first'),
            onPress: () => navigate(ROUTES.devicePasswordRecovery)
          }
        : undefined,
    [hasKeystoreRecovery, navigate, t]
  )
  const ambireAnalyticsOption = (
    <OptOutControlOption
      settingsItemId="ambireAnalytics"
      title={t(SETTINGS_ITEMS.ambireAnalytics.title)}
      description={t(SETTINGS_ITEMS.ambireAnalytics.description)}
      icon={<TrendingIcon width={24} height={24} color={theme.iconPrimary} />}
      flag="ambireAnalytics"
      // Mobile has no Email Vault, so nothing there needs analytics
      requiredBy={isMobile ? undefined : ambireAnalyticsRequiredBy}
    />
  )

  return (
    <View style={isWeb && spacings.mb2Xl}>
      <AmbireApiOptions />
      <OptOutControlOption
        settingsItemId="gasTank"
        title={t(SETTINGS_ITEMS.gasTank.title)}
        description={t(SETTINGS_ITEMS.gasTank.description)}
        icon={<GasTankIcon width={24} height={24} color={theme.iconPrimary} />}
        flag="gasTank"
      />
      <View style={[spacings.mlLg, spacings.plTy]}>
        <OptOutControlOption
          settingsItemId="erc4337"
          title={t(SETTINGS_ITEMS.erc4337.title)}
          description={t(SETTINGS_ITEMS.erc4337.description)}
          icon={<LightningIcon width={24} height={24} color={theme.iconPrimary} />}
          flag="erc4337"
          requiredBy={erc4337RequiredBy}
        />
      </View>
      {isMobile ? (
        ambireAnalyticsOption
      ) : (
        <>
          <OptOutControlOption
            settingsItemId="emailVault"
            title={t(SETTINGS_ITEMS.emailVault.title)}
            description={t(SETTINGS_ITEMS.emailVault.description)}
            icon={<EmailVaultIcon width={24} height={24} color={theme.iconPrimary} />}
            flag="emailVault"
            action={emailVaultAction}
          />
          <View style={[spacings.mlLg, spacings.plTy]}>{ambireAnalyticsOption}</View>
        </>
      )}
      <OptOutControlOption
        settingsItemId="eip7702"
        title={t(SETTINGS_ITEMS.eip7702.title)}
        description={t(SETTINGS_ITEMS.eip7702.description)}
        icon={<LightningIcon width={24} height={24} color={theme.iconPrimary} />}
        flag="eip7702"
      />
      <OptOutControlOption
        settingsItemId="keepEnsProfilesUpToDate"
        title={t(SETTINGS_ITEMS.keepEnsProfilesUpToDate.title)}
        description={t(SETTINGS_ITEMS.keepEnsProfilesUpToDate.description)}
        icon={<EnsIcon width={20} height={20} color={theme.iconPrimary} />}
        flag="keepEnsProfilesUpToDate"
      />
      <OptOutControlOption
        settingsItemId="safeApi"
        title={t(SETTINGS_ITEMS.safeApi.title)}
        description={t(SETTINGS_ITEMS.safeApi.description)}
        icon={<SafeIconGray width={24} height={24} />}
        flag="safeApi"
        disableConfirmation={safeApiDisableConfirmation}
      />
      <SwapProviderControlOption />
      <CrashAnalyticsControlOption />
      <OptOutControlOption
        settingsItemId="ledgerSigningReports"
        title={t(SETTINGS_ITEMS.ledgerSigningReports.title)}
        description={t(SETTINGS_ITEMS.ledgerSigningReports.description)}
        icon={<LedgerLetterIcon width={24} height={24} color={theme.iconPrimary} />}
        flag="ledgerSigningReports"
      />
    </View>
  )
}

export default React.memo(PrivacyOptOutsList)
