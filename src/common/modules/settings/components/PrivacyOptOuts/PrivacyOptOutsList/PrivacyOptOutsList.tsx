import React, { useMemo } from 'react'
import { View } from 'react-native'

import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import { ROUTES } from '@common/modules/router/constants/common'
import CrashAnalyticsControlOption from '@common/modules/settings/components/General/CrashAnalyticsControlOption'
import AmbireApiOptions from '@common/modules/settings/components/PrivacyOptOuts/AmbireApiOptions'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import SwapProviderControlOption from '@common/modules/settings/components/PrivacyOptOuts/SwapProviderControlOption'
import spacings from '@common/styles/spacings'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

// Inside the option it depends on, which already has the padding and the background
const SUB_OPTION_STYLE = { ...spacings.ph0, ...spacings.pv0, ...spacings.mb0 }

const selectHasSafeAccounts = (state: AllControllersMappingType['AccountsController']) =>
  state.accounts.some((account) => !!account.safeCreation)

const selectHasKeystoreRecovery = (state: AllControllersMappingType['EmailVaultController']) =>
  state.hasKeystoreRecovery

const PrivacyOptOutsList = () => {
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
      icon={<PrivacyItemIconTile type="trend" />}
      flag="ambireAnalytics"
      // Mobile has no Email Vault, so nothing there needs analytics
      requiredBy={isMobile ? undefined : ambireAnalyticsRequiredBy}
      style={isMobile ? undefined : SUB_OPTION_STYLE}
    />
  )

  return (
    <View>
      <AmbireApiOptions />
      <OptOutControlOption
        settingsItemId="gasTank"
        title={t(SETTINGS_ITEMS.gasTank.title)}
        description={t(SETTINGS_ITEMS.gasTank.description)}
        icon={<PrivacyItemIconTile type="fuel" />}
        flag="gasTank"
        subOptions={
          <OptOutControlOption
            settingsItemId="erc4337"
            title={t(SETTINGS_ITEMS.erc4337.title)}
            description={t(SETTINGS_ITEMS.erc4337.description)}
            icon={<PrivacyItemIconTile type="lightning" />}
            flag="erc4337"
            requiredBy={erc4337RequiredBy}
            style={SUB_OPTION_STYLE}
          />
        }
      />
      {isMobile ? (
        ambireAnalyticsOption
      ) : (
        <OptOutControlOption
          settingsItemId="emailVault"
          title={t(SETTINGS_ITEMS.emailVault.title)}
          description={t(SETTINGS_ITEMS.emailVault.description)}
          icon={<PrivacyItemIconTile type="mail" />}
          flag="emailVault"
          action={emailVaultAction}
          subOptions={ambireAnalyticsOption}
        />
      )}
      <OptOutControlOption
        settingsItemId="eip7702"
        title={t(SETTINGS_ITEMS.eip7702.title)}
        description={t(SETTINGS_ITEMS.eip7702.description)}
        icon={<PrivacyItemIconTile type="lightning" />}
        flag="eip7702"
      />
      <OptOutControlOption
        settingsItemId="domainsLookupAllAccounts"
        title={t(SETTINGS_ITEMS.domainsLookupAllAccounts.title)}
        description={t(SETTINGS_ITEMS.domainsLookupAllAccounts.description)}
        icon={<PrivacyItemIconTile type="users" />}
        flag="domainsLookupAllAccounts"
      />
      <OptOutControlOption
        settingsItemId="domainsAvatars"
        title={t(SETTINGS_ITEMS.domainsAvatars.title)}
        description={t(SETTINGS_ITEMS.domainsAvatars.description)}
        icon={<PrivacyItemIconTile type="user" />}
        flag="domainsAvatars"
      />
      <OptOutControlOption
        settingsItemId="domainsCcipRead"
        title={t(SETTINGS_ITEMS.domainsCcipRead.title)}
        description={t(SETTINGS_ITEMS.domainsCcipRead.description)}
        icon={<PrivacyItemIconTile type="search" />}
        flag="domainsCcipRead"
      />
      <OptOutControlOption
        settingsItemId="safeApi"
        title={t(SETTINGS_ITEMS.safeApi.title)}
        description={t(SETTINGS_ITEMS.safeApi.description)}
        icon={<PrivacyItemIconTile type="safe" />}
        flag="safeApi"
        disableConfirmation={safeApiDisableConfirmation}
      />
      <OptOutControlOption
        settingsItemId="dappCatalog"
        title={t(SETTINGS_ITEMS.dappCatalog.title)}
        description={t(SETTINGS_ITEMS.dappCatalog.description)}
        icon={<PrivacyItemIconTile type="search" />}
        flag="dappCatalog"
      />
      <SwapProviderControlOption />
      <CrashAnalyticsControlOption />
      <OptOutControlOption
        settingsItemId="ledgerSigningReports"
        title={t(SETTINGS_ITEMS.ledgerSigningReports.title)}
        description={t(SETTINGS_ITEMS.ledgerSigningReports.description)}
        icon={<PrivacyItemIconTile type="ledger" />}
        flag="ledgerSigningReports"
      />
    </View>
  )
}

export default React.memo(PrivacyOptOutsList)
