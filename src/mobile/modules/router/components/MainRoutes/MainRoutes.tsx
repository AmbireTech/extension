import React from 'react'
import { Route, Routes } from 'react-router-native'

import AuthenticatedRoute from '@common/modules/router/components/AuthenticatedRoute'
import KeystoreUnlockedRoute from '@common/modules/router/components/KeystoreUnlockedRoute'
import WalletStakingScreen from '@mobile/modules/wallet-staking/screens/WalletStakingScreen'
import { ROUTES } from '@common/modules/router/constants/common'
import AccountPersonalizeScreen from '@mobile/modules/account-personalize/screens/AccountPersonalizeScreen'
import AccountPickerScreen from '@mobile/modules/account-picker/screens/AccountPickerScreen'
import AccountSelectScreen from '@mobile/modules/account-select/screens/AccountSelectScreen'
import GetStartedScreen from '@mobile/modules/auth/screens/GetStartedScreen'
import ImportExistingAccountSelectorScreen from '@mobile/modules/auth/screens/ImportExistingAccountSelectorScreen'
import ImportSmartAccountJsonScreen from '@mobile/modules/auth/screens/ImportSmartAccountJson'
import MigrationOnboardingScreen from '@mobile/modules/auth/screens/MigrationOnboardingScreen'
import PrivateKeyImportScreen from '@mobile/modules/auth/screens/PrivateKeyImportScreen'
import SafeCreateScreen from '@mobile/modules/auth/screens/SafeCreateScreen'
import SafeImportScreen from '@mobile/modules/auth/screens/SafeImportScreen'
import SafeImportByOwnerScreen from '@mobile/modules/auth/screens/SafeImportByOwnerScreen'
import SeedPhraseImportScreen from '@mobile/modules/auth/screens/SeedPhraseImportScreen'
import ViewOnlyAccountAdderScreen from '@mobile/modules/auth/screens/ViewOnlyAccountAdderScreen'
import ExploreScreen from '@mobile/modules/explore/screens/ExploreScreen'
import ExploreSectionScreen from '@mobile/modules/explore/screens/ExploreSectionScreen'
import LatticeConnectScreen from '@mobile/modules/hardware-wallet/screens/LatticeConnectScreen'
import LedgerConnectScreen from '@mobile/modules/hardware-wallet/screens/LedgerConnectScreen'
import QrConnectScreen from '@mobile/modules/hardware-wallet/screens/QrConnectScreen'
import TrezorConnectScreen from '@mobile/modules/hardware-wallet/screens/TrezorConnectScreen'
import KeyStoreSetupScreen from '@mobile/modules/keystore/screens/KeyStoreSetupScreen'
import PrivacyNetworkConnectionScreen from '@mobile/modules/privacy-setup/screens/PrivacyNetworkConnectionScreen'
import PrivacySetupScreen from '@mobile/modules/privacy-setup/screens/PrivacySetupScreen'
import NetworksScreen from '@mobile/modules/networks/screens'
import QrReaderScreen from '@mobile/modules/qr-reader/screens/QrReaderScreen'
import ReceiveScreen from '@mobile/modules/receive/screens/ReceiveScreen'
import NavMenu from '@mobile/modules/router/components/NavMenu'
import AboutSettingsScreen from '@mobile/modules/settings/screens/AboutSettingsScreen'
import AccountSmartSettingsScreen from '@mobile/modules/settings/screens/AccountSmartSettingsScreen'
import AccountsSettingsScreen from '@mobile/modules/settings/screens/AccountsSettingsScreen'
import AddressBookSettingsScreen from '@mobile/modules/settings/screens/AddressBookSettingsScreen'
import ChangeAppPasswordScreen from '@mobile/modules/settings/screens/ChangeAppPasswordScreen'
import GeneralSettingsScreen from '@mobile/modules/settings/screens/GeneralSettingsScreen'
import ManageTokensSettingsScreen from '@mobile/modules/settings/screens/ManageTokensSettingsScreen'
import NetworksSettingsScreen from '@mobile/modules/settings/screens/NetworksSettingsScreen'
import NotificationsSettingsScreen from '@mobile/modules/notifications/screens/NotificationsSettingsScreen'
import RecoveryPhrasesSettingsScreen from '@mobile/modules/settings/screens/RecoveryPhrasesSettingsScreen'
import TermsSettingsScreen from '@mobile/modules/settings/screens/TermsSettingsScreen'
import SwapAndBridgeScreen from '@mobile/modules/swap-and-bridge/screens/SwapAndBridgeScreen'
import TokenDetailsScreen from '@mobile/modules/token-details/screens/TokenDetailsScreen'
import TrendingTokenDetailsScreen from '@common/modules/token-details/screens/TrendingTokenDetailsScreen'
import TrendingTokensScreen from '@common/modules/explore/screens/TrendingTokensScreen'
import TransferScreen from '@mobile/modules/transfer/screens/TransferScreen'
import ImportFromExtensionScreen from '@mobile/modules/app-data-sync/screens/ImportFromExtensionScreen'
import DappWebViewScreen from '@mobile/modules/webview/screens/DappWebViewScreen'

// The location these routes match is the one `AppRoutes` scopes the context to.
const MainRoutes = () => {
  return (
    <Routes>
      <Route path={ROUTES.keyStoreSetup} element={<KeyStoreSetupScreen />} />
      <Route element={<KeystoreUnlockedRoute />}>
        <Route path={ROUTES.getStarted} element={<GetStartedScreen />} />
        <Route path={ROUTES.migrationOnboarding} element={<MigrationOnboardingScreen />} />
        <Route path={ROUTES.privacySetup} element={<PrivacySetupScreen isOnboarding />} />
        <Route
          path={ROUTES.privacySetupNetworkConnection}
          element={<PrivacyNetworkConnectionScreen />}
        />
        <Route path={ROUTES.viewOnlyAccountAdder} element={<ViewOnlyAccountAdderScreen />} />
        <Route
          path={ROUTES.importExistingAccount}
          element={<ImportExistingAccountSelectorScreen />}
        />
        <Route path={ROUTES.ledgerConnect} element={<LedgerConnectScreen />} />
        <Route path={ROUTES.trezorConnect} element={<TrezorConnectScreen />} />
        <Route path={ROUTES.latticeConnect} element={<LatticeConnectScreen />} />
        <Route path={ROUTES.qrConnect} element={<QrConnectScreen />} />
        <Route path={ROUTES.importFromExtension} element={<ImportFromExtensionScreen />} />

        <Route path={ROUTES.importPrivateKey} element={<PrivateKeyImportScreen />} />
        <Route path={ROUTES.importSeedPhrase} element={<SeedPhraseImportScreen />} />
        <Route path={ROUTES.importSmartAccountJson} element={<ImportSmartAccountJsonScreen />} />
        <Route path={ROUTES.safeImportAddress} element={<SafeImportScreen />} />
        <Route path={ROUTES.safeImportByOwner} element={<SafeImportByOwnerScreen />} />
        <Route path={ROUTES.safeCreate} element={<SafeCreateScreen />} />

        <Route path={ROUTES.accountPicker} element={<AccountPickerScreen />} />
        <Route path={ROUTES.accountPersonalize} element={<AccountPersonalizeScreen />} />

        <Route element={<AuthenticatedRoute />}>
          <Route path={ROUTES.receive} element={<ReceiveScreen />} />
          <Route path={ROUTES.transfer} element={<TransferScreen />} />
          <Route path={ROUTES.topUpGasTank} element={<TransferScreen isTopUpScreen />} />
          <Route path={ROUTES.accountSelect} element={<AccountSelectScreen />} />
          <Route path={ROUTES.tokenDetails} element={<TokenDetailsScreen />} />
          <Route path={ROUTES.trendingTokens} element={<TrendingTokensScreen />} />
          <Route path={ROUTES.trendingTokenDetails} element={<TrendingTokenDetailsScreen />} />
          <Route path={ROUTES.networks} element={<NetworksScreen />} />
          <Route path={ROUTES.swapAndBridge} element={<SwapAndBridgeScreen />} />
          <Route path={ROUTES.menu} element={<NavMenu />} />
          <Route path={ROUTES.generalSettings} element={<GeneralSettingsScreen />} />
          <Route path={ROUTES.accountsSettings} element={<AccountsSettingsScreen />} />
          <Route path={ROUTES.accountSmartSettings} element={<AccountSmartSettingsScreen />} />
          <Route path={ROUTES.addressBook} element={<AddressBookSettingsScreen />} />
          <Route path={ROUTES.devicePasswordChange} element={<ChangeAppPasswordScreen />} />
          <Route path={ROUTES.networksSettings} element={<NetworksSettingsScreen />} />
          <Route path={ROUTES.manageTokens} element={<ManageTokensSettingsScreen />} />
          <Route
            path={ROUTES.recoveryPhrasesSettings}
            element={<RecoveryPhrasesSettingsScreen />}
          />
          <Route path={ROUTES.optOuts} element={<PrivacySetupScreen />} />
          <Route
            path={ROUTES.optOutsNetworkConnection}
            element={<PrivacyNetworkConnectionScreen />}
          />
          <Route path={ROUTES.notificationsSettings} element={<NotificationsSettingsScreen />} />
          <Route path={ROUTES.settingsAbout} element={<AboutSettingsScreen />} />
          <Route path={ROUTES.settingsTerms} element={<TermsSettingsScreen />} />
          <Route path={ROUTES.explore} element={<ExploreScreen />} />
          <Route path={ROUTES.exploreSection} element={<ExploreSectionScreen />} />
          <Route path={ROUTES.walletStaking} element={<WalletStakingScreen />} />
          <Route path={ROUTES.dappWebView} element={<DappWebViewScreen />} />
          <Route path={ROUTES.qrReader} element={<QrReaderScreen />} />
        </Route>
      </Route>
      {/* Fallback route to suppress "No routes matched location" warnings when multiple Routes blocks are rendered */}
      <Route path="*" element={null} />
    </Routes>
  )
}

export default MainRoutes
