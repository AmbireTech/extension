import type { FeatureFlags } from '@ambire-common/consts/featureFlags'
import type { PrivacyItemIconType } from '@common/assets/svg/PrivacyItemIcon'
import { SETTINGS_ITEMS, SettingsItem } from '@common/modules/settings/constants/settingsItems'
import { CURRENT_SETTINGS_PLATFORM } from '@common/modules/settings/constants/settingsPages'

/** Who a feature sends data to, as the privacy setup groups the features */
export type PrivacyOptionGroup = 'ambireApi' | 'otherServices'

type PrivacyOption = {
  icon: PrivacyItemIconType
  group: PrivacyOptionGroup
}

// Every flag, so a new one can't be left out, in the order of the Custom tab. The one place for
// their icons, which the Custom tab uses too. The group is who gets the data, e.g. Email Vault and
// the analytics send it to Ambire. The Gas Tank does too, but stays with ERC-4337, which it needs
const PRIVACY_OPTIONS: Record<keyof FeatureFlags, PrivacyOption> = {
  networkConfig: { icon: 'network', group: 'ambireApi' },
  tokenAndDefiAutoDiscovery: { icon: 'coins', group: 'ambireApi' },
  tokenPrices: { icon: 'chart', group: 'ambireApi' },
  apiForFunctionSelectors: { icon: 'search', group: 'ambireApi' },
  ambireSmartAccounts: { icon: 'user', group: 'ambireApi' },
  scamAndPhishingChecker: { icon: 'shield', group: 'ambireApi' },
  swapAndBridgeTokenInfo: { icon: 'swap', group: 'ambireApi' },
  walletStakingWithdrawalsLookup: { icon: 'withdraw', group: 'ambireApi' },
  gasTank: { icon: 'fuel', group: 'otherServices' },
  erc4337: { icon: 'lightning', group: 'otherServices' },
  emailVault: { icon: 'mail', group: 'ambireApi' },
  ambireAnalytics: { icon: 'trend', group: 'ambireApi' },
  eip7702: { icon: 'lightning', group: 'otherServices' },
  domainsLookupAllAccounts: { icon: 'users', group: 'otherServices' },
  domainsAvatars: { icon: 'user', group: 'otherServices' },
  domainsCcipRead: { icon: 'search', group: 'otherServices' },
  safeApi: { icon: 'safe', group: 'otherServices' },
  dappCatalog: { icon: 'search', group: 'otherServices' },
  ledgerSigningReports: { icon: 'ledger', group: 'otherServices' }
}

/** The icon of a feature's row in the privacy setup and the privacy settings */
export const getPrivacyOptionIcon = (flag: keyof FeatureFlags) => PRIVACY_OPTIONS[flag].icon

/** The features the user can turn on and off on this platform, in the order of the Custom tab */
export const PRIVACY_OPTION_FLAGS = (Object.keys(PRIVACY_OPTIONS) as (keyof FeatureFlags)[]).filter(
  // E.g. mobile has no Email Vault
  (flag) => {
    const settingsItem: SettingsItem = SETTINGS_ITEMS[flag]
    return settingsItem.platforms.includes(CURRENT_SETTINGS_PLATFORM)
  }
)

/** Whether a feature sends data to Ambire or to another service */
export const isPrivacyOptionInGroup = (flag: keyof FeatureFlags, group: PrivacyOptionGroup) =>
  PRIVACY_OPTIONS[flag].group === group
