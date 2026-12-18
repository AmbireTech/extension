import React from 'react'
import { View } from 'react-native'

import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import { getPrivacyOptionIcon } from '@common/modules/privacy-setup/helpers/privacyOptions'
import CrashAnalyticsControlOption from '@common/modules/settings/components/General/CrashAnalyticsControlOption'
import AmbireApiOptions from '@common/modules/settings/components/PrivacyOptOuts/AmbireApiOptions'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import SwapProviderControlOption from '@common/modules/settings/components/PrivacyOptOuts/SwapProviderControlOption'
import useOptOutExtras from '@common/modules/settings/components/PrivacyOptOuts/useOptOutExtras'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import spacings from '@common/styles/spacings'

// Inside the option it depends on, which already has the padding and the background
const SUB_OPTION_STYLE = { ...spacings.ph0, ...spacings.pv0, ...spacings.mb0 }

const PrivacyOptOutsList = () => {
  const { t } = useTranslation()
  const { requiredBy, action, disableConfirmation } = useOptOutExtras()
  const ambireAnalyticsOption = (
    <OptOutControlOption
      settingsItemId="ambireAnalytics"
      title={t(SETTINGS_ITEMS.ambireAnalytics.title)}
      description={t(SETTINGS_ITEMS.ambireAnalytics.description)}
      icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('ambireAnalytics')} />}
      flag="ambireAnalytics"
      // Mobile has no Email Vault, so nothing there needs analytics
      requiredBy={requiredBy.ambireAnalytics}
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
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('gasTank')} />}
        flag="gasTank"
        subOptions={
          <OptOutControlOption
            settingsItemId="erc4337"
            title={t(SETTINGS_ITEMS.erc4337.title)}
            description={t(SETTINGS_ITEMS.erc4337.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('erc4337')} />}
            flag="erc4337"
            requiredBy={requiredBy.erc4337}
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
          icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('emailVault')} />}
          flag="emailVault"
          action={action.emailVault}
          subOptions={ambireAnalyticsOption}
        />
      )}
      <OptOutControlOption
        settingsItemId="eip7702"
        title={t(SETTINGS_ITEMS.eip7702.title)}
        description={t(SETTINGS_ITEMS.eip7702.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('eip7702')} />}
        flag="eip7702"
      />
      <OptOutControlOption
        settingsItemId="domainsLookupAllAccounts"
        title={t(SETTINGS_ITEMS.domainsLookupAllAccounts.title)}
        description={t(SETTINGS_ITEMS.domainsLookupAllAccounts.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('domainsLookupAllAccounts')} />}
        flag="domainsLookupAllAccounts"
      />
      <OptOutControlOption
        settingsItemId="domainsAvatars"
        title={t(SETTINGS_ITEMS.domainsAvatars.title)}
        description={t(SETTINGS_ITEMS.domainsAvatars.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('domainsAvatars')} />}
        flag="domainsAvatars"
      />
      <OptOutControlOption
        settingsItemId="domainsCcipRead"
        title={t(SETTINGS_ITEMS.domainsCcipRead.title)}
        description={t(SETTINGS_ITEMS.domainsCcipRead.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('domainsCcipRead')} />}
        flag="domainsCcipRead"
      />
      <OptOutControlOption
        settingsItemId="safeApi"
        title={t(SETTINGS_ITEMS.safeApi.title)}
        description={t(SETTINGS_ITEMS.safeApi.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('safeApi')} />}
        flag="safeApi"
        disableConfirmation={disableConfirmation.safeApi}
      />
      <OptOutControlOption
        settingsItemId="dappCatalog"
        title={t(SETTINGS_ITEMS.dappCatalog.title)}
        description={t(SETTINGS_ITEMS.dappCatalog.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('dappCatalog')} />}
        flag="dappCatalog"
      />
      <SwapProviderControlOption />
      <CrashAnalyticsControlOption />
      <OptOutControlOption
        settingsItemId="ledgerSigningReports"
        title={t(SETTINGS_ITEMS.ledgerSigningReports.title)}
        description={t(SETTINGS_ITEMS.ledgerSigningReports.description)}
        icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('ledgerSigningReports')} />}
        flag="ledgerSigningReports"
      />
    </View>
  )
}

export default React.memo(PrivacyOptOutsList)
