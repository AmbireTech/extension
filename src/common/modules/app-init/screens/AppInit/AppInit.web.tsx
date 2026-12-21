import '@web/utils/instrument'

import React from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { BrowserRouter, HashRouter } from 'react-router-dom'

import ErrorComponent from '@common/components/ErrorBoundary'
import { GlobalTooltip } from '@common/components/GlobalTooltip'
import { ErrorBoundary } from '@common/config/analytics/CrashAnalytics.web'
import { isAmbireIceEnabled } from '@common/config/env'
import { BiometricsProvider } from '@common/contexts/biometricsContext'
import { ControllerStoreProvider } from '@common/contexts/controllerStoreContext'
import { NetInfoProvider } from '@common/contexts/netInfoContext'
import { ThemeProvider } from '@common/contexts/themeContext'
import { ToastProvider } from '@common/contexts/toastContext'
import useFonts from '@common/hooks/useFonts'
import AppRouter from '@common/modules/app-init/components/AppRouter'
import GestureHandler from '@common/modules/app-init/screens/AppInit/GestureHandler'
import { AuthProvider } from '@common/modules/auth/contexts/authContext'
import { OnboardingNavigationProvider } from '@common/modules/auth/contexts/onboardingNavigationContext'
import TrezorSuiteInfoSheet from '@common/modules/hardware-wallets/components/TrezorSuiteInfoSheet'
import { PortalHost, PortalProvider } from '@gorhom/portal'
import { TrueSheetProvider } from '@lodev09/react-native-true-sheet'
import SidePanelTooNarrowOverlay from '@web/components/SidePanelTooNarrowOverlay'
import { isExtension } from '@web/constants/browserapi'
import { ControllersMiddlewareProvider } from '@web/contexts/controllersMiddlewareContext'
import { ControllersStateLoadedProvider } from '@web/contexts/controllersStateLoadedContext'
import AmbireIcePassphraseSheet from '@web/modules/hardware-wallet/components/AmbireIcePassphraseSheet/AmbireIcePassphraseSheet'

const Router = isExtension ? HashRouter : BrowserRouter

const errorComponent = ({ error }: { error: Error }) => <ErrorComponent error={error} />

const AppInit = () => {
  const { fontsLoaded } = useFonts()

  if (!fontsLoaded) return null

  const appContent = (
    // Sheets portal to the global host, and from there into the provider's container on the page
    <TrueSheetProvider>
      <AppRouter />
      {/* The background asks for the Ambire Ice passphrase on whichever page is open */}
      {isExtension && isAmbireIceEnabled && <AmbireIcePassphraseSheet />}
      {/* Shown before importing from or signing with a Trezor, see `ensureTrezorSuiteInfoSeen` */}
      {isExtension && <TrezorSuiteInfoSheet />}
      <PortalHost name="global" />
      {/* Above everything, the splash included - the width is known right away, so a too-narrow
      sidebar shows this from the first frame instead of the splash or the dashboard first */}
      <SidePanelTooNarrowOverlay />
    </TrueSheetProvider>
  )

  return (
    <Router>
      <PortalProvider>
        <GlobalTooltip />
        <SafeAreaProvider>
          <ToastProvider>
            <ErrorBoundary fallback={errorComponent as any}>
              <ControllerStoreProvider withErrorToasts>
                <ControllersMiddlewareProvider>
                  <ThemeProvider>
                    <GestureHandler>
                      <ControllersStateLoadedProvider>
                        <NetInfoProvider>
                          <AuthProvider>
                            <BiometricsProvider>
                              <OnboardingNavigationProvider>
                                {appContent}
                              </OnboardingNavigationProvider>
                            </BiometricsProvider>
                          </AuthProvider>
                        </NetInfoProvider>
                      </ControllersStateLoadedProvider>
                    </GestureHandler>
                  </ThemeProvider>
                </ControllersMiddlewareProvider>
              </ControllerStoreProvider>
            </ErrorBoundary>
          </ToastProvider>
        </SafeAreaProvider>
      </PortalProvider>
    </Router>
  )
}

export default AppInit
