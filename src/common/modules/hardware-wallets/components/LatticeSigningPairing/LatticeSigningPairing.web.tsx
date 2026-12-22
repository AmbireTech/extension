import React, { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import Button, { BUTTON_HEIGHT } from '@common/components/Button'
import FooterGlassView from '@common/components/FooterGlassView'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useControllerState from '@common/hooks/useControllerState'
import CompactFooterButtons from '@common/modules/sign-account-op/components/Footer/CompactFooterButtons'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  LatticePairingStatus,
  LatticePairingSteps
} from '@web/modules/hardware-wallet/components/LatticePairing'

import type { LatticeSigningPairingProps } from './LatticeSigningPairing'

/** The wide layout keeps `smaller` buttons, but as tall as the compact ones, like `Estimation` */
const WIDE_BUTTON_STYLE = { height: BUTTON_HEIGHT }
const WIDE_CANCEL_BUTTON_STYLE = { ...WIDE_BUTTON_STYLE, ...spacings.mrLg }

const selectSigningStatus = (state: AllControllersMappingType['LatticeController']) =>
  state.signingStatus

const selectCustomRelayUrl = (state: AllControllersMappingType['LatticeController']) =>
  state.customRelayUrl

const selectSigningUnavailableCount = (state: AllControllersMappingType['LatticeController']) =>
  state.signingUnavailableCount

/**
 * The Lattice1 part of the signing window (see `LatticeSigningPairingProps`). When the Lattice1
 * is unavailable, trying again keeps what to check on the screen and tells when it failed again,
 * as that can take only a moment (e.g. the user's own relay is down).
 */
const LatticeSigningPairing = ({ keyType, children, illustration }: LatticeSigningPairingProps) => {
  const { t } = useTranslation()
  const { state: signingStatus, dispatch } = useController('LatticeController', selectSigningStatus)
  const { isCompactLayout } = useCompactLayout()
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

  const cancelSigning = useCallback(
    () => dispatch({ type: 'method', params: { method: 'cancelSigningConnection', args: [] } }),
    [dispatch]
  )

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
    const cancelButton = (
      <Button
        type="danger"
        text={t('Cancel signing')}
        onPress={cancelSigning}
        hasBottomSpacing={false}
        size={isCompactLayout ? 'regular' : 'smaller'}
        style={isCompactLayout ? flexbox.flex1 : WIDE_CANCEL_BUTTON_STYLE}
        testID="lattice-cancel-signing-button"
      />
    )
    const tryAgainButton = (
      <Button
        text={isRetrying ? t('Connecting...') : t('Try again')}
        disabled={isRetrying}
        onPress={retryConnecting}
        hasBottomSpacing={false}
        size={isCompactLayout ? 'regular' : 'smaller'}
        style={isCompactLayout ? common.fullWidth : WIDE_BUTTON_STYLE}
        testID="lattice-retry-signing-button"
      />
    )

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
        {/* Like the buttons under the fee on the sign screen (see `Estimation`) */}
        {isCompactLayout ? (
          <CompactFooterButtons
            isEvenSplit
            secondaryActions={cancelButton}
            primaryAction={tryAgainButton}
          />
        ) : (
          <FooterGlassView size="sm" absolute={false} isSimpleBlur={false}>
            {cancelButton}
            {tryAgainButton}
          </FooterGlassView>
        )}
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
      <Button
        type="danger"
        text={t('Cancel signing')}
        onPress={cancelSigning}
        hasBottomSpacing={false}
        style={spacings.mtLg}
        testID="lattice-cancel-signing-button"
      />
    </View>
  )
}

export default React.memo(LatticeSigningPairing)
