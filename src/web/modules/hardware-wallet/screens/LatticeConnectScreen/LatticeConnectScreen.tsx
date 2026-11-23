import React, { useCallback, useRef, useState } from 'react'
import { View } from 'react-native'

import GridPlusIcon from '@common/assets/svg/GridPlusIcon'
import Alert from '@common/components/Alert'
import Button from '@common/components/Button'
import Panel from '@common/components/Panel'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import useAccountPickerHardwareInit from '@common/modules/hardware-wallets/hooks/useAccountPickerHardwareInit'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import {
  LatticeCredentialsForm,
  LatticePairingCodeForm,
  useLatticePairing
} from '@web/modules/hardware-wallet/components/LatticePairing'
import { LATTICE_REQUEST_TIMEOUT_MS } from '@web/modules/hardware-wallet/controllers/LatticeController/latticePairing'

const ICON_SIZE = 64
const SMALL_SPINNER_STYLE = { width: 20, height: 20 }
const REQUEST_TIMEOUT_SECONDS = LATTICE_REQUEST_TIMEOUT_MS / 1000

/**
 * Connects a GridPlus Lattice1 to import its accounts, without the Lattice Connector:
 * reconnects the saved Lattice1, or pairs one with its device ID, the password Ambire pairs
 * with and the code it shows. Once connected, the account picker lists its accounts.
 */
const LatticeConnectScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { goToPrevRoute } = useOnboardingNavigation()
  const initAccountPicker = useAccountPickerHardwareInit()
  const {
    step,
    error,
    isBusy,
    pendingPairing,
    connectSavedLattice,
    connectWithCredentials,
    submitPairingCode,
    requestNewPairingCode,
    cancelPairing,
    switchToAnotherLattice
  } = useLatticePairing()
  // Blocks a second press while the account picker is set up, without waiting for a re-render
  const isContinuingRef = useRef(false)
  const [isContinuing, setIsContinuing] = useState(false)

  const continueToAccounts = useCallback(async () => {
    if (isContinuingRef.current) return

    isContinuingRef.current = true
    setIsContinuing(true)
    try {
      // Moves on to the account picker once the controller has set it up
      await initAccountPicker({ type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE' })
    } catch (e) {
      // The controller reports its own failures, here the button only becomes usable again
      console.error('Failed to set the account picker up for the Lattice1', e)
    } finally {
      isContinuingRef.current = false
      setIsContinuing(false)
    }
  }, [initAccountPicker])

  // Typing the device ID and password or the code means the user connects this Lattice1, so
  // its accounts open right away
  const handleConnectWithCredentials = useCallback(
    async (deviceId: string, password: string) => {
      const reply = await connectWithCredentials(deviceId, password)
      if (reply?.result === 'paired') await continueToAccounts()
    },
    [connectWithCredentials, continueToAccounts]
  )

  const handleSubmitPairingCode = useCallback(
    async (code: string) => {
      const reply = await submitPairingCode(code)
      if (reply?.result === 'paired') await continueToAccounts()
    },
    [submitPairingCode, continueToAccounts]
  )

  // The forms show no progress of their own, and a Lattice1 that can't be reached takes until
  // the timeout to fail
  const isWaitingForLattice = isBusy && (step === 'credentials' || step === 'code')

  const handleLeaveCode = useCallback(() => {
    if (pendingPairing?.isReconnect) {
      void switchToAnotherLattice()
      return
    }

    cancelPairing()
  }, [pendingPairing?.isReconnect, switchToAnotherLattice, cancelPairing])

  const renderStep = () => {
    if (step === 'credentials') {
      return (
        <LatticeCredentialsForm
          isBusy={isBusy || isContinuing}
          onSubmit={handleConnectWithCredentials}
        />
      )
    }

    // The waiting pairing can arrive after the reply that moved to this step
    if (step === 'code' && pendingPairing) {
      return (
        <LatticePairingCodeForm
          // A new code starts with an empty field and a new countdown
          key={pendingPairing?.codeShownAt ?? 'no-code'}
          pendingPairing={pendingPairing}
          hasError={!!error}
          isBusy={isBusy || isContinuing}
          onSubmit={handleSubmitPairingCode}
          onRequestNewCode={requestNewPairingCode}
          onLeave={handleLeaveCode}
        />
      )
    }

    if (step === 'connected') {
      return (
        <View>
          <Text fontSize={14} weight="medium" style={spacings.mbXl}>
            {t('Your Lattice1 is connected.')}
          </Text>
          <Button
            text={isContinuing ? t('Loading accounts...') : t('Continue')}
            disabled={isContinuing || isBusy}
            onPress={continueToAccounts}
            testID="lattice-continue-button"
          />
          <Button
            type="ghost"
            text={t('Use another Lattice1')}
            disabled={isContinuing || isBusy}
            onPress={switchToAnotherLattice}
            hasBottomSpacing={false}
            testID="lattice-use-another-button"
          />
        </View>
      )
    }

    // Reconnecting the saved Lattice1, or waiting for the pairing that needs a code. With an
    // error, e.g. when forgetting the Lattice1 failed after its pairing was cancelled, the
    // user can try again
    if (!error) {
      return (
        <View style={[flexbox.alignCenter, spacings.pvXl]}>
          <Spinner />
          <Text fontSize={14} appearance="secondaryText" style={spacings.mtSm}>
            {t('Connecting to your Lattice1...')}
          </Text>
        </View>
      )
    }

    return (
      <View>
        <Button
          text={t('Try again')}
          disabled={isBusy}
          onPress={connectSavedLattice}
          testID="lattice-retry-button"
        />
        <Button
          type="ghost"
          text={t('Use another Lattice1')}
          disabled={isBusy}
          onPress={switchToAnotherLattice}
          hasBottomSpacing={false}
          testID="lattice-use-another-button"
        />
      </View>
    )
  }

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      <TabLayoutWrapperMainContent>
        <Panel
          spacingsSize="small"
          type="onboarding"
          withBackButton
          onBackButtonPress={goToPrevRoute}
          title={t('Connect Lattice1')}
        >
          <View style={[flexbox.alignCenter, spacings.mbXl]}>
            <GridPlusIcon width={ICON_SIZE} height={ICON_SIZE} />
          </View>
          {/* Not under a field, as the errors are about the Lattice1 or the connection */}
          {!!error && <Alert type="error" size="sm" title={t(error)} style={spacings.mbXl} />}
          {isWaitingForLattice && (
            <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbXl]}>
              <Spinner style={SMALL_SPINNER_STYLE} />
              <Text fontSize={14} appearance="secondaryText" style={[spacings.mlSm, flexbox.flex1]}>
                {t('Connecting to your Lattice1. This can take up to {{seconds}} seconds.', {
                  seconds: REQUEST_TIMEOUT_SECONDS
                })}
              </Text>
            </View>
          )}
          {renderStep()}
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(LatticeConnectScreen)
