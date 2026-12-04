import { FC } from 'react'
import { SvgProps } from 'react-native-svg'

import AccountsIcon from '@common/assets/svg/AccountsIcon'
import AddressBookIcon from '@common/assets/svg/AddressBookIcon'
import AmbireLogoSquare from '@common/assets/svg/AmbireLogoSquare'
import BellIcon from '@common/assets/svg/BellIcon'
import BugIcon from '@common/assets/svg/BugIcon'
import CustomTokensIcon from '@common/assets/svg/CustomTokensIcon'
import HelpIcon from '@common/assets/svg/HelpIcon'
import KeyStoreSettingsIcon from '@common/assets/svg/KeyStoreSettingsIcon'
import NetworksIcon from '@common/assets/svg/NetworksIcon'
import PasswordRecoverySettingsIcon from '@common/assets/svg/PasswordRecoverySettingsIcon'
import PrivacyIcon from '@common/assets/svg/PrivacyIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import SidebarSecurityIcon from '@common/assets/svg/SidebarSecurityIcon'
import SignedMessageIcon from '@common/assets/svg/SignedMessageIcon'
import StarFilledIcon from '@common/assets/svg/StarFilledIcon'
import TransactionHistoryIcon from '@common/assets/svg/TransactionHistoryIcon'
import { isMobile } from '@common/config/env'
import { EXTENSION_STORE_REVIEWS_URL } from '@common/constants/stores'
import { ROUTES } from '@common/modules/router/constants/common'

export type SettingsPlatform = 'web' | 'mobile'

/** The platform this build runs on */
export const CURRENT_SETTINGS_PLATFORM: SettingsPlatform = isMobile ? 'mobile' : 'web'

/** Text that differs between the extension and the mobile app */
export type PlatformText = string | Record<SettingsPlatform, string>

/** Returns the text for the platform this build runs on */
export const getPlatformText = (text: PlatformText): string =>
  typeof text === 'string' ? text : text[CURRENT_SETTINGS_PLATFORM]

export type SettingsPageKey =
  | 'general'
  | 'notifications'
  | 'accounts'
  | 'address-book'
  | 'networks'
  | 'transactions'
  | 'messages'
  | 'recovery-phrases'
  | 'device-password-change'
  | 'device-password-set'
  | 'device-password-recovery'
  | 'opt-outs'
  | 'manage-tokens'
  | 'about'
  | 'rate-us'
  | 'help-center'
  | 'report-issue'

export type SettingsPageGroup = 'main' | 'other'

/** Wallet state that decides whether some settings links show */
export interface SettingsPageVisibilityState {
  hasPasswordSecret: boolean
  isEmailVaultReady: boolean
  hasKeystoreRecovery: boolean
}

export interface SettingsPage {
  label: PlatformText
  path: string
  Icon: FC<SvgProps>
  iconSize?: number
  isExternal?: boolean
  /** Extra words the settings search matches, not shown */
  keywords?: string[]
  /** Hides the link on that platform when it returns false */
  isVisible?: Partial<Record<SettingsPlatform, (state: SettingsPageVisibilityState) => boolean>>
}

/** Every settings page that a menu links to */
export const SETTINGS_PAGES: Record<SettingsPageKey, SettingsPage> = {
  general: {
    keywords: ['preferences'],
    label: 'General',
    Icon: SettingsIcon,
    path: ROUTES.generalSettings
  },
  // Only the mobile app has push notifications, so only its menu links here
  notifications: {
    keywords: ['push notifications', 'alerts'],
    label: 'Notifications',
    Icon: BellIcon,
    path: ROUTES.notificationsSettings
  },
  accounts: {
    keywords: ['wallets', 'rename account', 'remove account', 'export private key'],
    label: 'Accounts',
    Icon: AccountsIcon,
    path: ROUTES.accountsSettings
  },
  'address-book': {
    keywords: ['contacts', 'add contact', 'saved addresses'],
    label: { web: 'Address Book', mobile: 'Address book' },
    Icon: AddressBookIcon,
    path: ROUTES.addressBook
  },
  networks: {
    keywords: ['chains', 'RPC', 'RPC URL', 'custom network', 'block explorer', 'bundler'],
    label: 'Networks',
    Icon: NetworksIcon,
    path: ROUTES.networksSettings
  },
  transactions: {
    keywords: ['history', 'activity'],
    label: 'Transaction history',
    Icon: TransactionHistoryIcon,
    path: ROUTES.transactions
  },
  messages: {
    keywords: ['signatures', 'signed messages'],
    label: 'Signed messages',
    Icon: SignedMessageIcon,
    path: ROUTES.signedMessages
  },
  'recovery-phrases': {
    keywords: ['seed phrase', 'mnemonic', 'backup', 'secret phrase'],
    label: 'Recovery phrases',
    Icon: SidebarSecurityIcon,
    path: ROUTES.recoveryPhrasesSettings
  },
  'device-password-change': {
    keywords: ['password', 'change password'],
    label: { web: 'Extension password', mobile: 'Change app password' },
    Icon: KeyStoreSettingsIcon,
    path: ROUTES.devicePasswordChange,
    isVisible: { web: ({ hasPasswordSecret }) => hasPasswordSecret }
  },
  // If the KeyStore device password is not configured yet, link to the DevicePassword->Set route
  // instead of the DevicePassword->Change route.
  'device-password-set': {
    keywords: ['password', 'set password'],
    label: 'Extension password',
    Icon: KeyStoreSettingsIcon,
    path: ROUTES.devicePasswordSet,
    isVisible: { web: ({ hasPasswordSecret }) => !hasPasswordSecret }
  },
  'device-password-recovery': {
    keywords: ['forgot password', 'email', 'reset password'],
    label: 'Password recovery',
    Icon: PasswordRecoverySettingsIcon,
    path: ROUTES.devicePasswordRecovery,
    isVisible: {
      web: ({ isEmailVaultReady, hasKeystoreRecovery }) => isEmailVaultReady && hasKeystoreRecovery
    }
  },
  'opt-outs': {
    keywords: ['privacy', 'tracking', 'feature flags'],
    label: 'Privacy opt-outs',
    Icon: PrivacyIcon,
    path: ROUTES.optOuts
  },
  'manage-tokens': {
    keywords: ['add token', 'custom token', 'hide token', 'NFT', 'collectibles'],
    label: 'Custom assets',
    Icon: CustomTokensIcon,
    path: ROUTES.manageTokens
  },
  about: {
    keywords: ['version', 'terms'],
    label: { web: 'About Ambire', mobile: 'About' },
    Icon: AmbireLogoSquare,
    path: ROUTES.settingsAbout
  },
  'rate-us': {
    label: 'Rate us',
    Icon: StarFilledIcon,
    iconSize: 18,
    path: EXTENSION_STORE_REVIEWS_URL,
    isExternal: true
  },
  'help-center': {
    keywords: ['support', 'FAQ'],
    label: 'Help center',
    Icon: HelpIcon,
    path: 'https://help.ambire.com/en',
    isExternal: true
  },
  'report-issue': {
    keywords: ['bug', 'support'],
    label: 'Report an issue',
    Icon: BugIcon,
    path: 'https://help.ambire.com/en',
    isExternal: true
  }
}

/** The links of each settings menu group, in display order, per platform */
export const SETTINGS_MENUS: Record<
  SettingsPlatform,
  Record<SettingsPageGroup, SettingsPageKey[]>
> = {
  web: {
    main: [
      'general',
      'accounts',
      'address-book',
      'networks',
      'transactions',
      'messages',
      'recovery-phrases',
      'device-password-change',
      'device-password-set',
      'device-password-recovery',
      'opt-outs',
      // Disabled for now - will be added in future releases
      // {
      //   key: 'email-vault',
      //   Icon: ({color }: SvgProps) => (
      //     <EmailVaultIcon strokeWidth={3.5} width={24} height={24} color={color} />
      //   )),
      //   label: 'Ambire Cloud (coming soon)',
      //   path: '/settings/email-vault'
      // },
      'manage-tokens'
    ],
    other: ['about', 'rate-us', 'help-center', 'report-issue']
  },
  mobile: {
    main: [
      'general',
      'notifications',
      'accounts',
      'address-book',
      'networks',
      'recovery-phrases',
      'device-password-change',
      'opt-outs',
      'manage-tokens'
      // {
      //   key: 'transactions',
      //   Icon: TransactionHistoryIcon,
      //   label: 'Transaction history',
      //   path: ROUTES.transactions
      // },
      // {
      //   key: 'messages',
      //   Icon: SignedMessageIcon,
      //   label: 'Signed messages',
      //   path: ROUTES.signedMessages
      // },
      // {
      //   key: 'device-password-change',
      //   Icon: KeyStoreSettingsIcon,
      //   label: 'Extension password',
      //   path: ROUTES.devicePasswordChange
      // },
      // {
      //   key: 'device-password-recovery',
      //   Icon: PasswordRecoverySettingsIcon,
      //   label: 'Password recovery',
      //   path: ROUTES.devicePasswordRecovery
      // },
      // {
      //   key: 'opt-outs',
      //   Icon: PrivacyIcon,
      //   label: 'Privacy opt-outs',
      //   path: ROUTES.optOuts
      // },
      // Disabled for now - will be added in future releases
      // {
      //   key: 'email-vault',
      //   Icon: ({color }: SvgProps) => (
      //     <EmailVaultIcon strokeWidth={3.5} width={24} height={24} color={color} />
      //   )),
      //   label: 'Ambire Cloud (coming soon)',
      //   path: '/settings/email-vault'
      // }
    ],
    other: ['help-center', 'report-issue', 'about']
  }
}
