import {
  PlatformText,
  SettingsPageKey,
  SettingsPlatform
} from '@common/modules/settings/constants/settingsPages'

export interface SettingsItem {
  /** The settings page that shows the row */
  pageKey: SettingsPageKey
  title: string
  description?: PlatformText
  platforms: SettingsPlatform[]
}

/** Text of each settings row, kept in one place so every screen that shows or finds a setting uses the same words */
export const SETTINGS_ITEMS = {
  lockAmbire: {
    pageKey: 'general',
    title: 'Lock Ambire',
    description:
      'Lock the Ambire Wallet extension, requiring your password the next time you use it.',
    platforms: ['web']
  },
  biometrics: {
    pageKey: 'general',
    title: 'Biometrics unlock',
    description: {
      web: 'Use WebAuthn biometrics to unlock your wallet on this device.',
      mobile: 'Use biometrics to unlock your wallet.'
    },
    platforms: ['web', 'mobile']
  },
  autoLock: {
    pageKey: 'general',
    title: 'Auto-lock device',
    description: 'Set a timer, after which the Ambire Wallet will be automatically locked.',
    platforms: ['web']
  },
  sidePanel: {
    pageKey: 'general',
    title: 'Side panel mode',
    description: 'Open the wallet in the browser side panel instead of a popup.',
    platforms: ['web']
  },
  theme: {
    pageKey: 'general',
    title: 'Theme mode',
    description: 'Choose between light, dark or system mode.',
    platforms: ['web', 'mobile']
  },
  avatarType: {
    pageKey: 'general',
    title: 'Account icon',
    description: 'Choose from three unique icon styles to help you identify accounts at a glance.',
    platforms: ['web', 'mobile']
  },
  borrowedFunds: {
    pageKey: 'general',
    title: 'Subtract loans from balance',
    description:
      'Your total balance will subtract the money you owe to apps like Aave, Morpho or Compound.',
    platforms: ['web', 'mobile']
  },
  logLevel: {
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
    pageKey: 'opt-outs',
    title: 'Gas Tank',
    description: 'Pay network fees cross chain. Requires ERC-4337 smart account features.',
    platforms: ['web', 'mobile']
  },
  erc4337: {
    pageKey: 'opt-outs',
    title: 'ERC-4337 smart account features',
    description:
      'Use bundlers and paymasters for smart account gas estimation, Gas Tank, sponsored gas, and token fee payments.',
    platforms: ['web', 'mobile']
  },
  ambireAnalytics: {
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
    pageKey: 'opt-outs',
    title: 'ERC-7702 smart account features',
    description: `Do not upgrade standard EOA accounts to smart accounts (disabling this doesn't auto revoke any delegations you have set up on your accounts)`,
    platforms: ['web', 'mobile']
  },
  keepEnsProfilesUpToDate: {
    pageKey: 'opt-outs',
    title: 'Keep ENS profiles up to date',
    description:
      'Automatically update ENS names and load profile pictures. This improves freshness, but may reduce privacy by linking your accounts together.',
    platforms: ['web', 'mobile']
  },
  safeApi: {
    pageKey: 'opt-outs',
    title: 'Sync Safe accounts',
    description:
      "Find Safe accounts to import and keep them in sync with the other owners and your other devices. This sends your Safe and owner addresses, what you sign, your signatures and the app that asked for them to Safe's servers.",
    platforms: ['web', 'mobile']
  },
  swapProvider: {
    pageKey: 'opt-outs',
    title: 'Swap & Bridge Providers',
    platforms: ['web', 'mobile']
  },
  crashAnalytics: {
    pageKey: 'opt-outs',
    title: 'Crash analytics',
    description:
      'Help us fix issues faster with anonymous error reports, no personal identifiable info collected.',
    platforms: ['web', 'mobile']
  },
  ledgerSigningReports: {
    pageKey: 'opt-outs',
    title: 'Send signing reports to Ledger',
    description:
      'To protect your privacy, Ambire disables Ledger’s signing reports by default. The official Ledger integration otherwise sends Ledger a report every time you approve a transaction or signature, including the network, the address you interact with, your device model and software versions, and whether the details were shown in a readable way.',
    platforms: ['web', 'mobile']
  },
  batching: {
    pageKey: 'networks',
    title: 'RPC Batching',
    description: 'Enable RPC batching on supported networks.',
    platforms: ['web', 'mobile']
  },
  termsOfService: {
    pageKey: 'about',
    title: 'Terms of Service',
    description: 'Take a moment to review the full Terms of Service of Ambire Wallet.',
    platforms: ['web', 'mobile']
  },
  newsletter: {
    pageKey: 'about',
    title: 'Newsletter subscription',
    description:
      'Sign up for our newsletter and be the first to know about our exciting new features and updates.',
    platforms: ['web', 'mobile']
  }
} satisfies Record<string, SettingsItem>

export type SettingsItemId = keyof typeof SETTINGS_ITEMS
