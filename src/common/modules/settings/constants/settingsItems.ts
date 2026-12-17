import { isAmbireNext, isDev } from '@common/config/env'
import { ROUTES } from '@common/modules/router/constants/common'
import {
  CURRENT_SETTINGS_PLATFORM,
  PlatformText,
  SettingsPageKey,
  SettingsPlatform
} from '@common/modules/settings/constants/settingsPages'
import { isSidePanelSupported } from '@common/modules/settings/utils/isSidePanelSupported'

/** Device and wallet state that decides whether some settings rows show */
export interface SettingsItemVisibilityState {
  hasPasswordSecret: boolean
  canEnableBiometrics: boolean
}

export interface SettingsItem {
  /** The settings page that shows the row */
  pageKey: SettingsPageKey
  title: string
  description?: PlatformText
  platforms: SettingsPlatform[]
  /** Extra words the settings search matches, not shown */
  keywords?: string[]
  /** Where a search result opens, when not the page itself, like a link that opens a sheet */
  searchPath?: string
  /** Whether the row shows on that platform, for rows that hide themselves on some devices or wallets */
  isVisible?: Partial<Record<SettingsPlatform, (state: SettingsItemVisibilityState) => boolean>>
}

/** Whether the RPC batching option shows, only in development and Ambire Next builds */
export const isBatchingVisible = () => isDev || isAmbireNext

/** Text of each settings row, kept in one place so every screen that shows or finds a setting uses the same words */
export const SETTINGS_ITEMS = {
  lockAmbire: {
    keywords: ['lock'],
    pageKey: 'general',
    title: 'Lock Ambire',
    description:
      'Lock the Ambire Wallet extension, requiring your password the next time you use it.',
    platforms: ['web']
  },
  biometrics: {
    keywords: ['fingerprint', 'face id', 'touch id', 'passkey'],
    pageKey: 'general',
    title: 'Biometrics unlock',
    description: {
      web: 'Use WebAuthn biometrics to unlock your wallet on this device.',
      mobile: 'Use biometrics to unlock your wallet.'
    },
    platforms: ['web', 'mobile'],
    isVisible: {
      web: ({ hasPasswordSecret, canEnableBiometrics }) => hasPasswordSecret && canEnableBiometrics,
      mobile: ({ canEnableBiometrics }) => canEnableBiometrics
    }
  },
  autoLock: {
    keywords: ['timeout', 'lock timer'],
    pageKey: 'general',
    title: 'Auto-lock device',
    description: 'Set a timer, after which the Ambire Wallet will be automatically locked.',
    platforms: ['web']
  },
  sidePanel: {
    keywords: ['popup'],
    pageKey: 'general',
    title: 'Side panel mode',
    description: 'Open the wallet in the browser side panel instead of a popup.',
    platforms: ['web'],
    isVisible: { web: isSidePanelSupported }
  },
  theme: {
    keywords: ['dark mode', 'light mode', 'appearance'],
    pageKey: 'general',
    title: 'Theme mode',
    description: 'Choose between light, dark or system mode.',
    platforms: ['web', 'mobile']
  },
  avatarType: {
    keywords: ['avatar', 'identicon', 'blockies'],
    pageKey: 'general',
    title: 'Account icon',
    description: 'Choose from three unique icon styles to help you identify accounts at a glance.',
    platforms: ['web', 'mobile']
  },
  browserNotifications: {
    keywords: ['alerts', 'popups'],
    pageKey: 'general',
    title: 'Notifications',
    description: 'Show browser notifications, like when a transaction is sent or the wallet locks.',
    platforms: ['web']
  },
  borrowedFunds: {
    keywords: ['debt', 'loans', 'balance'],
    pageKey: 'general',
    title: 'Subtract loans from balance',
    description:
      'Your total balance will subtract the money you owe to apps like Aave, Morpho or Compound.',
    platforms: ['web', 'mobile']
  },
  nameServices: {
    keywords: ['ENS', 'WNS', 'GNS', 'Namoshi', 'domains', 'names'],
    pageKey: 'general',
    title: 'Name services',
    description:
      'Choose which name services the wallet uses to show names for addresses and to send to names.',
    platforms: ['web', 'mobile']
  },
  logLevel: {
    keywords: ['debug', 'console'],
    pageKey: 'general',
    title: 'Development logs',
    description: 'Expose technical details in your browser console only, never shared.',
    platforms: ['web']
  },
  ambireApi: {
    pageKey: 'opt-outs',
    title: 'Ambire API',
    platforms: ['web', 'mobile']
  },
  networkConfig: {
    pageKey: 'opt-outs',
    title: 'Networks configuration',
    description: `Fetch the latest network configuration data that's the most compatible with Ambire.`,
    platforms: ['web', 'mobile']
  },
  tokenAndDefiAutoDiscovery: {
    pageKey: 'opt-outs',
    title: 'Tokens, NFTs & DeFi positions auto discovery',
    description:
      'Fetch tokens, token icons and positions via Ambire API, using third party providers',
    platforms: ['web', 'mobile']
  },
  tokenPrices: {
    pageKey: 'opt-outs',
    title: 'Token prices',
    description: `Fetch token prices through Ambire's API. When off, prices are read from the network directly: fewer tokens get a price, and price changes and market data aren't shown.`,
    platforms: ['web', 'mobile']
  },
  apiForFunctionSelectors: {
    pageKey: 'opt-outs',
    title: 'Transaction arguments decoding',
    description: `Use Ambire's API to decode transaction arguments and show action names when signing calls`,
    platforms: ['web', 'mobile']
  },
  ambireSmartAccounts: {
    pageKey: 'opt-outs',
    title: 'Ambire Smart accounts',
    description:
      'Find and manage Ambire V1 smart accounts. Newly created V2 accounts are unaffected',
    platforms: ['web', 'mobile']
  },
  scamAndPhishingChecker: {
    pageKey: 'opt-outs',
    title: 'Scam & phishing checker',
    description: `Check websites against Ambire's scam and phishing blocklist`,
    platforms: ['web', 'mobile']
  },
  swapAndBridgeTokenInfo: {
    pageKey: 'opt-outs',
    title: 'Enrich swap and bridge token info & trending tokens',
    description:
      'Show the exchanges a token is traded on when picking a token to receive. Show trending tokens. This sends the addresses of the listed tokens to Ambire’s price API.',
    platforms: ['web', 'mobile']
  },
  walletStakingWithdrawalsLookup: {
    pageKey: 'opt-outs',
    title: 'Find pending $WALLET withdrawals',
    description:
      'Automatically find your unstaked $WALLET that is waiting to be withdrawn. This sends your account address to Ambire. If you turn this off, we only check the transactions made from this device, and you can enter the transaction ID of an unstake yourself.',
    platforms: ['web', 'mobile']
  },
  gasTank: {
    keywords: ['fees', 'gas'],
    pageKey: 'opt-outs',
    title: 'Gas Tank',
    description: 'Pay network fees cross chain. Requires ERC-4337 smart account features.',
    platforms: ['web', 'mobile']
  },
  erc4337: {
    keywords: ['paymaster', 'bundler'],
    pageKey: 'opt-outs',
    title: 'ERC-4337 smart account features',
    description:
      'Use bundlers and paymasters for smart account gas estimation, Gas Tank, sponsored gas, and token fee payments.',
    platforms: ['web', 'mobile']
  },
  ambireAnalytics: {
    keywords: ['telemetry', 'tracking'],
    pageKey: 'opt-outs',
    title: 'Anonymized analytics',
    description:
      "Share the app version, an anonymous ID of this installation and your account balance with Ambire's servers. Disables informational banners",
    platforms: ['web', 'mobile']
  },
  emailVault: {
    pageKey: 'opt-outs',
    title: 'Email Vault',
    description:
      'Reset your extension password by email if you forget it. Requires anonymized analytics.',
    platforms: ['web']
  },
  eip7702: {
    keywords: ['EIP-7702', 'delegation'],
    pageKey: 'opt-outs',
    title: 'ERC-7702 smart account features',
    description: `Do not upgrade standard EOA accounts to smart accounts (disabling this doesn't auto revoke any delegations you have set up on your accounts)`,
    platforms: ['web', 'mobile']
  },
  namePrivacy: {
    keywords: ['ENS', 'WNS', 'GNS', 'Namoshi', 'names', 'name service'],
    pageKey: 'opt-outs',
    title: 'Name services',
    platforms: ['web', 'mobile']
  },
  domainsLookupAllAccounts: {
    keywords: ['ENS', 'name service'],
    pageKey: 'opt-outs',
    title: 'Batch name service updates',
    description:
      'Updates the name service names of all your accounts in one background request. Every name stays current, but the name service can link your accounts together.',
    platforms: ['web', 'mobile']
  },
  domainsAvatars: {
    keywords: ['ENS', 'name service', 'profile picture'],
    pageKey: 'opt-outs',
    title: 'Load name service avatars',
    description:
      'Shows name service profile pictures next to accounts and addresses. Each image loads from a third-party server, which can log your IP address.',
    platforms: ['web', 'mobile']
  },
  domainsCcipRead: {
    keywords: ['ENS', 'name service', 'CCIP', 'offchain'],
    pageKey: 'opt-outs',
    title: 'External requests to resolve names',
    description:
      'Resolves name service names that are stored offchain. Your RPC provider resolves most names, but these need an HTTP request to a third-party server, which can log your IP address and the name.',
    platforms: ['web', 'mobile']
  },
  safeApi: {
    keywords: ['Safe', 'multisig'],
    pageKey: 'opt-outs',
    title: 'Sync Safe accounts',
    description:
      "Find Safe accounts to import and keep them in sync with the other owners and your other devices. This sends your Safe and owner addresses, what you sign, your signatures and the app that asked for them to Safe's servers.",
    platforms: ['web', 'mobile']
  },
  dappCatalog: {
    keywords: ['Explore', 'apps', 'dapps', 'DefiLlama', 'icons'],
    pageKey: 'opt-outs',
    title: 'App catalog in Explore',
    description:
      "Shows a list of popular apps to browse in Explore. The list is downloaded from DefiLlama, and the app logos load from the apps' own websites and other servers, which can see your IP address. The apps you connected to, added or starred stay either way, without their logos while it's off.",
    platforms: ['web', 'mobile']
  },
  swapProvider: {
    keywords: ['swap', 'bridge'],
    pageKey: 'opt-outs',
    title: 'Swap & Bridge Providers',
    platforms: ['web', 'mobile']
  },
  crashAnalytics: {
    keywords: ['sentry', 'error reports'],
    pageKey: 'opt-outs',
    title: 'Crash analytics',
    description:
      'Help us fix issues faster with anonymous error reports, no personal identifiable info collected.',
    platforms: ['web', 'mobile']
  },
  ledgerSigningReports: {
    keywords: ['hardware wallet'],
    pageKey: 'opt-outs',
    title: 'Send signing reports to Ledger',
    description:
      'To protect your privacy, Ambire disables Ledger’s signing reports by default. The official Ledger integration otherwise sends Ledger a report every time you approve a transaction or signature, including the network, the address you interact with, your device model and software versions, and whether the details were shown in a readable way.',
    platforms: ['web', 'mobile']
  },
  addNetwork: {
    pageKey: 'networks',
    title: 'Add network',
    description: 'Add a custom network with its own RPC URL.',
    keywords: ['custom network', 'chain', 'RPC'],
    platforms: ['web', 'mobile'],
    searchPath: `${ROUTES.networksSettings}?addNetwork`
  },
  batching: {
    keywords: ['RPC'],
    pageKey: 'networks',
    title: 'RPC Batching',
    description: 'Enable RPC batching on supported networks.',
    platforms: ['web', 'mobile'],
    isVisible: { web: isBatchingVisible, mobile: isBatchingVisible }
  },
  termsOfService: {
    pageKey: 'about',
    title: 'Terms of Service',
    description: 'Take a moment to review the full Terms of Service of Ambire Wallet.',
    platforms: ['web', 'mobile']
  },
  newsletter: {
    keywords: ['email'],
    pageKey: 'about',
    title: 'Newsletter subscription',
    description:
      'Sign up for our newsletter and be the first to know about our exciting new features and updates.',
    platforms: ['web', 'mobile']
  }
} satisfies Record<string, SettingsItem>

export type SettingsItemId = keyof typeof SETTINGS_ITEMS

/** Whether the settings row shows on this platform, for the device and wallet state given */
export const isSettingsItemVisible = (
  settingsItemId: SettingsItemId,
  state: SettingsItemVisibilityState
) => {
  const item: SettingsItem = SETTINGS_ITEMS[settingsItemId]
  if (!item.platforms.includes(CURRENT_SETTINGS_PLATFORM)) return false
  const isVisible = item.isVisible?.[CURRENT_SETTINGS_PLATFORM]

  return !isVisible || isVisible(state)
}
