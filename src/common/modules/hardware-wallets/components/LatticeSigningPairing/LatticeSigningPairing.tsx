import React, { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import type { ExternalKey } from '@ambire-common/interfaces/keystore'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import useController from '@common/hooks/useController'
import useControllerState from '@common/hooks/useControllerState'
import {
  LatticePairingStatus,
  LatticePairingSteps
} from '@common/modules/hardware-wallets/components/LatticePairing'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

type Props = {
  /** The type of the key signing, as only a Lattice1 key can need pairing */
  keyType: ExternalKey['type']
  /** The signing window's content, shown unless signing waits for the Lattice1 */
  children: React.ReactNode
  /**
   * The picture of the device connecting to Ambire. Shown above the content, or below the steps
   * of what to check, like in the Ledger connect sheet
   */
  illustration: React.ReactNode
}

const selectSigningStatus = (state: AllControllersMappingType['LatticeController']) =>
  state.signingStatus

const selectCustomRelayUrl = (state: AllControllersMappingType['LatticeController']) =>
  state.customRelayUrl

const selectSigningUnavailableCount = (state: AllControllersMappingType['LatticeController']) =>
  state.signingUnavailableCount

/**
 * In the hardware wallet signing window, shows that Ambire connects to the Lattice1 before
 * signing. When a signature waits for it, asks the user to connect it (there is no saved
 * Lattice1, or it no longer knows Ambire), or tells what to check and offers to try again (it's
 * off, offline or showing another screen). Trying again keeps what to check on the screen and
 * tells when it failed again, as that can take only a moment (e.g. the user's own relay is
 * down). Otherwise shows `children`. The signing window's "Cancel request" stops a signature
 * waiting for the Lattice1. Once the Lattice1 shows the request, it stops signing in Ambire
 * only: the Lattice1 can't cancel a request it shows.
 */
const LatticeSigningPairing = ({ keyType, children, illustration }: Props) => {
  const { t } = useTranslation()
  const { state: signingStatus, dispatch } = useController('LatticeController', selectSigningStatus)
  const { state: customRelayUrl } = useControllerState({
    id: 'LatticeController',
    selector: selectCustomRelayUrl
  })

  const { state: unavailableCount } = useControllerState({
    id: 'LatticeController',
    selector: selectSigningUnavailableCount
  })
  // `signingUnavailableCount` when the user tried again, null when they didn't
  const [unavailableCountAtRetry, setUnavailableCountAtRetry] = useState<number | null>(null)
  const isWaitingForLattice = signingStatus === 'unavailable' || signingStatus === 'connecting'
  // Connected, or needs pairing: the retry ended, so a later signature that finds the Lattice1
  // unavailable starts over. Reset while rendering, so it never shows the earlier retry as failed
  if (!isWaitingForLattice && unavailableCountAtRetry !== null) setUnavailableCountAtRetry(null)

  const hasRetried = isWaitingForLattice && unavailableCountAtRetry !== null
  const isRetrying = hasRetried && unavailableCount === unavailableCountAtRetry
  const hasRetryFailed = hasRetried && unavailableCount > unavailableCountAtRetry

  const retryConnecting = useCallback(() => {
    setUnavailableCountAtRetry(unavailableCount)
    dispatch({ type: 'method', params: { method: 'retrySigningConnection', args: [] } })
  }, [dispatch, unavailableCount])

  useEffect(() => {
    if (hasRetryFailed) playHaptic('error')
  }, [hasRetryFailed])

  if (keyType !== 'lattice' || !signingStatus) {
    return (
      <>
        {illustration}
        {children}
      </>
    )
  }

  // Instead of "Sending signing request...", as connecting can take until the timeout. Not when
  // the user tried again, which keeps what to check on the screen, so a quick failure doesn't
  // flash it away and back
  if (signingStatus === 'connecting' && !isRetrying) {
    return (
      <>
        {illustration}
        <View style={common.fullWidth}>
          <LatticePairingStatus error={null} isWaitingForLattice />
        </View>
      </>
    )
  }

  if (signingStatus === 'unavailable' || isRetrying) {
    return (
      <View style={common.fullWidth}>
        <Text fontSize={16} weight="medium" style={[text.center, spacings.mbLg]}>
          {t("Ambire can't connect to your Lattice1.")}
        </Text>
        {/* Laid out like the Ledger connect sheet: the steps, then the illustration */}
        <View style={flexbox.alignSelfCenter}>
          <Text weight="regular" fontSize={14} style={spacings.mbTy}>
            {t('1. Turn on your Lattice1 and enter its PIN to unlock it.')}
          </Text>
          <Text weight="regular" fontSize={14} style={spacings.mbTy}>
            {t('2. Connect it to the internet (Wi-Fi).')}
          </Text>
          <Text weight="regular" fontSize={14}>
            {t('3. If it shows another screen, go back to its home screen.')}
          </Text>
          {!!customRelayUrl && (
            <Text weight="regular" fontSize={14} style={spacings.mtTy}>
              {t('4. Check that your own relay at {{relayUrl}} is running.', {
                relayUrl: customRelayUrl
              })}
            </Text>
          )}
        </View>
        {illustration}
        {hasRetryFailed && (
          <Text
            fontSize={14}
            appearance="errorText"
            style={[text.center, spacings.mbSm]}
            testID="lattice-retry-failed"
          >
            {t("Still can't connect. Check the steps above, then try again.")}
          </Text>
        )}
        <Button
          text={isRetrying ? t('Connecting...') : t('Try again')}
          disabled={isRetrying}
          onPress={retryConnecting}
          hasBottomSpacing={false}
          testID="lattice-retry-signing-button"
        />
      </View>
    )
  }

  return (
    <View style={common.fullWidth}>
      {illustration}
      <Text fontSize={16} weight="medium" style={[text.center, spacings.mbXl]}>
        {t('Connect your Lattice1 to Ambire to sign.')}
      </Text>
      {/* Once connected, signing goes on by itself */}
      <LatticePairingSteps />
    </View>
  )
}

export default React.memo(LatticeSigningPairing)
