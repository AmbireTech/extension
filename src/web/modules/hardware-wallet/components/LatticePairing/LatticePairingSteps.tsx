import React, { ReactNode, useCallback } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import LatticeCredentialsForm from './LatticeCredentialsForm'
import LatticePairingCodeForm from './LatticePairingCodeForm'
import LatticePairingStatus from './LatticePairingStatus'
import useLatticePairing, { LatticePairing } from './useLatticePairing'

type Props = {
  /** Busy with something besides pairing, e.g. opening the account list, which disables the steps */
  isBusy?: boolean
  /** Called once the user paired the Lattice1 with the device ID and password or the code */
  onPaired?: () => void | Promise<void>
  /** What the connected step shows. Without it, the step shows progress, e.g. while signing goes on */
  renderConnected?: (pairing: LatticePairing) => ReactNode
}

/**
 * Connects a Lattice1, step by step: reconnects the saved one, or asks for the device ID and
 * password, then for the code the Lattice1 shows. Used by the connect screen and the signing
 * window, which add what happens once it is connected.
 */
const LatticePairingSteps = ({
  isBusy: isBusyWithOther = false,
  onPaired,
  renderConnected
}: Props) => {
  const { t } = useTranslation()
  const pairing = useLatticePairing()
  const {
    step,
    error,
    isBusy: isPairingBusy,
    pendingPairing,
    connectSavedLattice,
    connectWithCredentials,
    submitPairingCode,
    requestNewPairingCode,
    cancelPairing,
    switchToAnotherLattice
  } = pairing
  const isBusy = isPairingBusy || isBusyWithOther

  const handleConnectWithCredentials = useCallback(
    async (deviceId: string, password: string, relayUrl: string) => {
      const reply = await connectWithCredentials(deviceId, password, relayUrl)
      if (reply?.result === 'paired') await onPaired?.()
    },
    [connectWithCredentials, onPaired]
  )

  const handleSubmitPairingCode = useCallback(
    async (code: string) => {
      const reply = await submitPairingCode(code)
      if (reply?.result === 'paired') await onPaired?.()
    },
    [submitPairingCode, onPaired]
  )

  const handleLeaveCode = useCallback(() => {
    if (pendingPairing?.isReconnect) {
      void switchToAnotherLattice()
      return
    }

    cancelPairing()
  }, [pendingPairing?.isReconnect, switchToAnotherLattice, cancelPairing])

  const renderStep = () => {
    if (step === 'credentials') {
      return <LatticeCredentialsForm isBusy={isBusy} onSubmit={handleConnectWithCredentials} />
    }

    // The waiting pairing can arrive after the reply that moved to this step
    if (step === 'code' && pendingPairing) {
      return (
        <LatticePairingCodeForm
          // A new code starts with an empty field and a new countdown
          key={pendingPairing.codeShownAt ?? 'no-code'}
          pendingPairing={pendingPairing}
          hasError={!!error}
          isBusy={isBusy}
          onSubmit={handleSubmitPairingCode}
          onRequestNewCode={requestNewPairingCode}
          onLeave={handleLeaveCode}
        />
      )
    }

    if (step === 'connected' && renderConnected) return renderConnected(pairing)

    // Reconnecting the saved Lattice1, waiting for the pairing that needs a code, or connected
    // with nothing else to show. With an error, e.g. when forgetting the Lattice1 failed after
    // its pairing was cancelled, the user can try again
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
          type="outline"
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
    <View>
      <LatticePairingStatus
        error={error}
        // The forms show no progress of their own
        isWaitingForLattice={isPairingBusy && (step === 'credentials' || step === 'code')}
      />
      {renderStep()}
    </View>
  )
}

export default React.memo(LatticePairingSteps)
