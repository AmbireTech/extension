import React, { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Route, Routes, useLocation } from 'react-router-dom'

import { isAmbireIceEnabled, isPrivacyPoolsSupported } from '@common/config/env'
import TrendingTokensScreen from '@common/modules/explore/screens/TrendingTokensScreen'
import NoConnectionScreen from '@common/modules/no-connection/screens/NoConnectionScreen'
import AuthenticatedRoute from '@common/modules/router/components/AuthenticatedRoute'
import KeystoreUnlockedRoute from '@common/modules/router/components/KeystoreUnlockedRoute'
import RegularAccountRoute from '@common/modules/router/components/RegularAccountRoute'
import routesConfig from '@common/modules/router/config/routesConfig'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import TrendingTokenDetailsScreen from '@common/modules/token-details/screens/TrendingTokenDetailsScreen'
import AccountSelectScreen from '@web/modules/account-select/screens/AccountSelectScreen'
import GetEncryptionPublicKeyRequestScreen from '@web/modules/action-requests/screens/GetEncryptionPublicKeyRequestScreen'
import SidePanelNoAccountsScreen from '@web/modules/auth/screens/SidePanelNoAccountsScreen'
import ExploreScreen from '@web/modules/explore/screens/ExploreScreen'
import ExploreSectionScreen from '@web/modules/explore/screens/ExploreSectionScreen'
import NetworksScreen from '@web/modules/networks/screens'
import PrivacyPoolsSendScreen from '@web/modules/privacy-pools/screens/PrivacyPoolsSendScreen'
import PrivacyPoolsTokenDetailsScreen from '@web/modules/privacy-pools/screens/PrivacyPoolsTokenDetailsScreen'
import ReceiveScreen from '@web/modules/receive/screens/ReceiveScreen'
import NavMenu from '@web/modules/router/components/NavMenu'
import TabOnlyRoute from '@web/modules/router/components/TabOnlyRoute'
import {
  AuthGroupScreen,
  RequestWindowGroupScreen,
  SettingsGroupScreen
} from '@web/modules/router/route-bundles/groupScreens'
import { SettingsRoutesProvider } from '@web/modules/settings/contexts/SettingsRoutesContext'
import SurveyScreen from '@web/modules/survey/screens/SurveyScreen/SurveyScreen'
import SwapAndBridgeScreen from '@web/modules/swap-and-bridge/screens/SwapAndBridgeScreen'
import TokenDetailsScreen from '@web/modules/token-details/screens/TokenDetailsScreen'
import TransferScreen from '@web/modules/transfer/screens/TransferScreen'
import WalletStakingScreen from '@web/modules/wallet-staking/screens/WalletStakingScreen'

const MainRoutes = () => {
  const location = useLocation()
  const { t } = useTranslation()

  useEffect(() => {
    const trimmedPathName = location.pathname.replace(/^\/|\/$/g, '')
    const routeConfig = routesConfig[trimmedPathName as keyof typeof routesConfig]
    const withTitlePrefix = routeConfig?.withTitlePrefix ?? true
    const title = `${withTitlePrefix ? 'Ambire ' : ''}${routeConfig?.name || t('Wallet')}`

    document.title = title
  }, [location.pathname, t])

  return (
    // Rendering null instead of another Splash screen as before rendering this component, the Router component already renders a Splash screen while the controllers are loading.
    // We want to avoid displaying different Splash screens back to back and this loads pretty quickly
    <Suspense fallback={null}>
      <Routes>
        <Route path={WEB_ROUTES.noConnection} element={<NoConnectionScreen />} />
        {/* Side-panel empty state: must stay outside TabOnlyRoute so it can render in-panel. */}
        <Route path={WEB_ROUTES.sidePanelNoAccounts} element={<SidePanelNoAccountsScreen />} />

        <Route element={<TabOnlyRoute />}>
          <Route
            path={WEB_ROUTES.internalLogs}
            element={<SettingsGroupScreen pick={(m) => m.InternalLogsScreen} />}
          />
          <Route
            path={WEB_ROUTES.keyStoreSetup}
            element={<AuthGroupScreen pick={(m) => m.KeyStoreSetupScreen} />}
          />
          <Route
            path={WEB_ROUTES.keyStoreEmailRecovery}
            element={<AuthGroupScreen pick={(m) => m.KeyStoreEmailRecoveryScreen} />}
          />
          <Route
            path={WEB_ROUTES.keyStoreEmailRecoverySetNewPassword}
            element={<AuthGroupScreen pick={(m) => m.KeyStoreEmailRecoverySetNewPasswordScreen} />}
          />

          <Route element={<KeystoreUnlockedRoute />}>
            {/* Open during the first setup, but once set up, a locked wallet's settings stay locked */}
            <Route
              path={WEB_ROUTES.privacySetup}
              element={<SettingsGroupScreen pick={(m) => m.PrivacySetupScreen} />}
            />
            <Route
              path={WEB_ROUTES.privacySetupNetworkConnection}
              element={<SettingsGroupScreen pick={(m) => m.PrivacyNetworkConnectionScreen} />}
            />
            <Route
              path={WEB_ROUTES.getStarted}
              element={<AuthGroupScreen pick={(m) => m.GetStartedScreen} />}
            />
            <Route
              path={WEB_ROUTES.authEmailAccount}
              element={<AuthGroupScreen pick={(m) => m.EmailAccountScreen} />}
            />
            <Route
              path={WEB_ROUTES.authEmailLogin}
              element={<AuthGroupScreen pick={(m) => m.EmailLoginScreen} />}
            />
            <Route
              path={WEB_ROUTES.authEmailRegister}
              element={<AuthGroupScreen pick={(m) => m.EmailRegisterScreen} />}
            />
            <Route
              path={WEB_ROUTES.viewOnlyAccountAdder}
              element={<AuthGroupScreen pick={(m) => m.ViewOnlyAccountAdderScreen} />}
            />

            <Route
              path={WEB_ROUTES.importExistingAccount}
              element={<AuthGroupScreen pick={(m) => m.ImportExistingAccountSelectorScreen} />}
            />
            <Route
              path={WEB_ROUTES.ledgerConnect}
              element={<AuthGroupScreen pick={(m) => m.LedgerConnectScreen} />}
            />
            <Route
              path={WEB_ROUTES.oneKeyConnect}
              element={<AuthGroupScreen pick={(m) => m.OneKeyConnectScreen} />}
            />
            {isAmbireIceEnabled && (
              <Route
                path={WEB_ROUTES.ambireIceConnect}
                element={<AuthGroupScreen pick={(m) => m.AmbireIceConnectScreen} />}
              />
            )}
            <Route
              path={WEB_ROUTES.safeImportAddress}
              element={<AuthGroupScreen pick={(m) => m.SafeImportScreen} />}
            />
            <Route
              path={WEB_ROUTES.safeImportByOwner}
              element={<AuthGroupScreen pick={(m) => m.SafeImportByOwnerScreen} />}
            />
            <Route
              path={WEB_ROUTES.safeCreate}
              element={<AuthGroupScreen pick={(m) => m.SafeCreateScreen} />}
            />
            <Route
              path={WEB_ROUTES.qrConnect}
              element={<AuthGroupScreen pick={(m) => m.QrConnectScreen} />}
            />
            <Route
              path={WEB_ROUTES.pq1Connect}
              element={<AuthGroupScreen pick={(m) => m.PQ1ConnectScreen} />}
            />
            <Route
              path={WEB_ROUTES.latticeConnect}
              element={<AuthGroupScreen pick={(m) => m.LatticeConnectScreen} />}
            />
            <Route
              path={WEB_ROUTES.importPrivateKey}
              element={<AuthGroupScreen pick={(m) => m.PrivateKeyImportScreen} />}
            />
            <Route
              path={WEB_ROUTES.importSeedPhrase}
              element={<AuthGroupScreen pick={(m) => m.SeedPhraseImportScreen} />}
            />
            <Route
              path={WEB_ROUTES.importSmartAccountJson}
              element={<AuthGroupScreen pick={(m) => m.ImportSmartAccountJsonScreen} />}
            />

            <Route
              path={WEB_ROUTES.accountPicker}
              element={<AuthGroupScreen pick={(m) => m.AccountPickerScreen} />}
            />
            <Route
              path={WEB_ROUTES.accountPersonalize}
              element={<AuthGroupScreen pick={(m) => m.AccountPersonalizeScreen} />}
            />
            <Route
              path={WEB_ROUTES.onboardingCompleted}
              element={<AuthGroupScreen pick={(m) => m.OnboardingCompletedScreen} />}
            />
            <Route
              path={WEB_ROUTES.qrPermission}
              element={<AuthGroupScreen pick={(m) => m.QrCameraPermissionPage} />}
            />
            <Route
              path={WEB_ROUTES.importFromMobile}
              element={<AuthGroupScreen pick={(m) => m.ImportFromMobileScreen} />}
            />

            <Route element={<AuthenticatedRoute />}>
              <Route
                path={WEB_ROUTES.exportToMobile}
                element={<AuthGroupScreen pick={(m) => m.ExportToMobileScreen} />}
              />
              <Route element={<SettingsRoutesProvider />}>
                <Route
                  path={WEB_ROUTES.generalSettings}
                  element={<SettingsGroupScreen pick={(m) => m.GeneralSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.accountsSettings}
                  element={<SettingsGroupScreen pick={(m) => m.AccountsSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.recoveryPhrasesSettings}
                  element={<SettingsGroupScreen pick={(m) => m.RecoveryPhrasesSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.networksSettings}
                  element={<SettingsGroupScreen pick={(m) => m.NetworksSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.transactions}
                  element={<SettingsGroupScreen pick={(m) => m.TransactionHistorySettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.signedMessages}
                  element={
                    <SettingsGroupScreen pick={(m) => m.SignedMessageHistorySettingsScreen} />
                  }
                />
                <Route
                  path={WEB_ROUTES.manageTokens}
                  element={<SettingsGroupScreen pick={(m) => m.ManageTokensSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.devicePasswordSet}
                  element={<SettingsGroupScreen pick={(m) => m.DevicePasswordSetSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.devicePasswordChange}
                  element={
                    <SettingsGroupScreen pick={(m) => m.DevicePasswordChangeSettingsScreen} />
                  }
                />
                <Route
                  path={WEB_ROUTES.devicePasswordRecovery}
                  element={
                    <SettingsGroupScreen pick={(m) => m.DevicePasswordRecoverySettingsScreen} />
                  }
                />
                <Route
                  path={WEB_ROUTES.optOuts}
                  element={<SettingsGroupScreen pick={(m) => m.OptOutsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.optOutsNetworkConnection}
                  element={<SettingsGroupScreen pick={(m) => m.OptOutsNetworkConnectionScreen} />}
                />
                <Route
                  path={WEB_ROUTES.addressBook}
                  element={<SettingsGroupScreen pick={(m) => m.AddressBookSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.settingsTerms}
                  element={<SettingsGroupScreen pick={(m) => m.TermsSettingsScreen} />}
                />
                <Route
                  path={WEB_ROUTES.settingsAbout}
                  element={<SettingsGroupScreen pick={(m) => m.AboutSettingsScreen} />}
                />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route element={<KeystoreUnlockedRoute />}>
          <Route element={<AuthenticatedRoute />}>
            <Route element={<RegularAccountRoute />}>
              <Route path={WEB_ROUTES.transfer} element={<TransferScreen />} />
              <Route path={WEB_ROUTES.topUpGasTank} element={<TransferScreen isTopUpScreen />} />
              <Route path={WEB_ROUTES.swapAndBridge} element={<SwapAndBridgeScreen />} />
              <Route path={WEB_ROUTES.tokenDetails} element={<TokenDetailsScreen />} />
              <Route path={WEB_ROUTES.explore} element={<ExploreScreen />} />
              <Route path={WEB_ROUTES.exploreSection} element={<ExploreSectionScreen />} />
              <Route path={WEB_ROUTES.walletStaking} element={<WalletStakingScreen />} />
              <Route
                path={WEB_ROUTES.trendingTokenDetails}
                element={<TrendingTokenDetailsScreen />}
              />
            </Route>
            <Route path={WEB_ROUTES.receive} element={<ReceiveScreen />} />
            <Route path={WEB_ROUTES.networks} element={<NetworksScreen />} />
            {/* Unreachable where Privacy Pools are not supported, even by a typed-in URL */}
            {isPrivacyPoolsSupported && (
              <>
                <Route path={WEB_ROUTES.privacyPoolsSend} element={<PrivacyPoolsSendScreen />} />
                <Route
                  path={WEB_ROUTES.privacyPoolsTokenDetails}
                  element={<PrivacyPoolsTokenDetailsScreen />}
                />
              </>
            )}
            <Route
              path={WEB_ROUTES.signAccountOp}
              element={<RequestWindowGroupScreen pick={(m) => m.SignAccountOpScreen} />}
            />
            <Route
              path={WEB_ROUTES.signMessage}
              element={<RequestWindowGroupScreen pick={(m) => m.SignMessageScreen} />}
            />
            <Route
              path={WEB_ROUTES.benzin}
              element={<RequestWindowGroupScreen pick={(m) => m.BenzinScreen} />}
            />
            <Route
              path={WEB_ROUTES.switchAccount}
              element={<RequestWindowGroupScreen pick={(m) => m.SwitchAccountScreen} />}
            />

            <Route
              path={WEB_ROUTES.dappConnectRequest}
              element={<RequestWindowGroupScreen pick={(m) => m.DappConnectScreen} />}
            />
            <Route
              path={WEB_ROUTES.addChain}
              element={<RequestWindowGroupScreen pick={(m) => m.AddOrUpdateNetworkScreen} />}
            />
            <Route
              path={WEB_ROUTES.watchAsset}
              element={<RequestWindowGroupScreen pick={(m) => m.WatchTokenRequestScreen} />}
            />

            <Route
              path={WEB_ROUTES.getEncryptionPublicKeyRequest}
              element={<GetEncryptionPublicKeyRequestScreen />}
            />
            <Route
              path={WEB_ROUTES.decryptRequest}
              element={<RequestWindowGroupScreen pick={(m) => m.DecryptRequestScreen} />}
            />

            <Route path={WEB_ROUTES.menu} element={<NavMenu />} />
            <Route path={WEB_ROUTES.accountSelect} element={<AccountSelectScreen />} />
            <Route path={WEB_ROUTES.trendingTokens} element={<TrendingTokensScreen />} />
            <Route path={WEB_ROUTES.survey} element={<SurveyScreen />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}

export default MainRoutes
