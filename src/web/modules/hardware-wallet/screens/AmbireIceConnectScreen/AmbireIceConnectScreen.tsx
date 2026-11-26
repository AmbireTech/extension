import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import AmbireLogoSquare from '@common/assets/svg/AmbireLogoSquare'
import Button from '@common/components/Button'
import Input from '@common/components/Input'
import Panel from '@common/components/Panel'
import Text from '@common/components/Text'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useRoute from '@common/hooks/useRoute'
import useControllersMiddleware from '@common/hooks/useControllersMiddleware'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import useAccountPickerHardwareInit from '@common/modules/hardware-wallets/hooks/useAccountPickerHardwareInit'
import spacings from '@common/styles/spacings'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import {
  isAmbireIceWebUsbSupported,
  requestAmbireIceDevice
} from '@web/modules/hardware-wallet/ambire-ice/constants'
import pairAmbireIce from '@web/modules/hardware-wallet/ambire-ice/pairAmbireIce'
import { getAmbireIcePairing } from '@web/modules/hardware-wallet/ambire-ice/pairingStorage'
import { closeCurrentWindow } from '@web/extension-services/background/webapi/window'

const PAIRING_CODE_LENGTH = 6

type PendingPairingCode = { resolve: (code: string) => void; reject: (error: Error) => void }

type ConnectStatus = 'idle' | 'pairing' | 'awaitingCode' | 'connecting'

/**
 * Connects an Ambire Ice: allows Ambire to use it over WebUSB,
 * pairs with it once (with the code it shows) and then continues to the account picker, which
 * imports its keys as `ambire` keys (see `AmbireIceController`).
 */
const AmbireIceConnectScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { addToast } = useToast()
  const { goToPrevRoute } = useOnboardingNavigation()
  const initAccountPicker = useAccountPickerHardwareInit()
  const { search } = useRoute()
  // Opened by a signing that couldn't reach the device (not allowed in the browser yet, or not
  // paired since it was reset), rather than to import accounts: connects, then closes
  const isReauthorization = useMemo(
    () => new URLSearchParams(search).get('isReauthorization') === 'true',
    [search]
  )
  // Opened by the background when the device opens a session with passphrase protection on:
  // asks for the passphrase (or to type it on the device) and closes
  const isPassphrase = useMemo(
    () => new URLSearchParams(search).get('passphrase') === 'true',
    [search]
  )
  const { dispatch } = useControllersMiddleware()
  const [passphrase, setPassphrase] = useState('')
  // Whether this tab already answered the background (in the passphrase or reauthorization mode)
  const isTabAnsweredRef = useRef(false)

  const answerPassphrase = useCallback(
    async (answer: { passphrase: string } | { onDevice: true } | null) => {
      isTabAnsweredRef.current = true
      dispatch({ type: 'AMBIRE_ICE_PASSPHRASE_ANSWER', params: { answer } })
      setPassphrase('')
      await closeCurrentWindow()
    },
    [dispatch]
  )

  /** Lets the waiting signing go on: on the now connected Ice, or with the Trezor */
  const answerReauthorization = useCallback(
    async (answer: 'connected' | 'useTrezor' | null) => {
      isTabAnsweredRef.current = true
      dispatch({ type: 'AMBIRE_ICE_CONNECT_ANSWER', params: { answer } })
      await closeCurrentWindow()
    },
    [dispatch]
  )

  // Closing the tab without an answer cancels, so the signing fails now rather than at the
  // background's timeout
  useEffect(() => {
    if (!isPassphrase && !isReauthorization) return
    const onPageHide = () => {
      if (isTabAnsweredRef.current) return
      if (isPassphrase) {
        dispatch({ type: 'AMBIRE_ICE_PASSPHRASE_ANSWER', params: { answer: null } })
        return
      }
      dispatch({ type: 'AMBIRE_ICE_CONNECT_ANSWER', params: { answer: null } })
    }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [dispatch, isPassphrase, isReauthorization])
  // Blocks a second press while the first one is still running, without a re-render that
  // could happen before the browser's device prompt opens
  const isPressInProgressRef = useRef(false)
  const pendingPairingCodeRef = useRef<PendingPairingCode | null>(null)
  const [status, setStatus] = useState<ConnectStatus>('idle')
  const [pairingCode, setPairingCode] = useState('')

  useEffect(
    () => () => {
      pendingPairingCodeRef.current?.reject(new Error('Pairing was closed.'))
      pendingPairingCodeRef.current = null
    },
    []
  )

  const requestPairingCode = useCallback(
    () =>
      new Promise<string>((resolve, reject) => {
        pendingPairingCodeRef.current = { resolve, reject }
        setPairingCode('')
        setStatus('awaitingCode')
      }),
    []
  )

  const onSubmitPairingCode = useCallback(() => {
    if (pairingCode.trim().length !== PAIRING_CODE_LENGTH) return

    pendingPairingCodeRef.current?.resolve(pairingCode.trim())
    pendingPairingCodeRef.current = null
    setStatus('pairing')
  }, [pairingCode])

  const connect = useCallback(
    async ({ forcePairing }: { forcePairing: boolean }) => {
      if (isPressInProgressRef.current) return

      if (!isAmbireIceWebUsbSupported()) {
        addToast(
          t(
            "Your browser doesn't support WebUSB, which is required for the Ambire Ice. Please try using a Chromium-based browser."
          ),
          { type: 'error' }
        )
        return
      }

      isPressInProgressRef.current = true
      try {
        // WebUSB requires the permission prompt to start directly from the user gesture,
        // so it must happen before any state updates.
        const device = await requestAmbireIceDevice()

        if (isReauthorization) {
          setStatus('pairing')
          await pairAmbireIce(device, requestPairingCode, { reusePairing: !forcePairing })
          // The signing waits for this, and goes on to the Ice
          await answerReauthorization('connected')
          return
        }

        if (forcePairing || !(await getAmbireIcePairing())) {
          setStatus('pairing')
          await pairAmbireIce(device, requestPairingCode)
        }

        setStatus('connecting')
        try {
          // Moves on to the account picker once the controller has set it up. The background
          // reaches the Ambire Ice through its own controller, see `AmbireIceController`.
          await initAccountPicker({ type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_AMBIRE_ICE' })
        } catch (error) {
          // The controller reports its own failures, here the buttons only become usable again
          console.error('Failed to set the account picker up for the Ambire Ice', error)
        }
      } catch (error: any) {
        if (error?.name === 'NotFoundError') {
          addToast(t('No Ambire Ice was selected. Connect and unlock it, then try again.'), {
            type: 'warning'
          })
          return
        }

        console.error('Ambire Ice: failed to connect', error)
        captureException(error)
        addToast(error?.message || t('Could not connect to the Ambire Ice.'), { type: 'error' })
      } finally {
        isPressInProgressRef.current = false
        pendingPairingCodeRef.current = null
        setStatus('idle')
      }
    },
    [addToast, answerReauthorization, initAccountPicker, isReauthorization, requestPairingCode, t]
  )

  const onPressConnect = useCallback(() => connect({ forcePairing: false }), [connect])
  const onPressPairAgain = useCallback(() => connect({ forcePairing: true }), [connect])
  const onPressSignWithTrezor = useCallback(
    () => answerReauthorization('useTrezor'),
    [answerReauthorization]
  )

  const isBusy = status !== 'idle'

  const connectButtonTexts: Record<ConnectStatus, string> = useMemo(
    () => ({
      idle: t('Authorize & connect'),
      // The code input replaces the button then, kept for completeness
      awaitingCode: t('Authorize & connect'),
      pairing: t('Confirm on your Ambire Ice...'),
      connecting: t('Connecting...')
    }),
    [t]
  )

  if (isPassphrase) {
    return (
      <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
        <TabLayoutWrapperMainContent>
          <Panel spacingsSize="small" type="onboarding" title={t('Ambire Ice passphrase')}>
            <Text weight="medium" style={spacings.mbSm} fontSize={14}>
              {t(
                'Your Ambire Ice has passphrase protection on. Enter the passphrase of the wallet to open. It goes to the device and is not saved; Ambire asks again after you unplug the device or restart the browser.'
              )}
            </Text>
            <Text weight="medium" style={spacings.mbXl} fontSize={14}>
              {t('An empty passphrase opens the wallet without one.')}
            </Text>
            <Input
              label={t('Passphrase')}
              value={passphrase}
              onChangeText={setPassphrase}
              onSubmitEditing={() => answerPassphrase({ passphrase })}
              secureTextEntry
              autoFocus
            />
            <Button text={t('Continue')} onPress={() => answerPassphrase({ passphrase })} />
            <Button
              type="secondary"
              text={t('Enter on the device instead')}
              onPress={() => answerPassphrase({ onDevice: true })}
            />
            <Button
              type="ghost"
              text={t('Cancel')}
              onPress={() => answerPassphrase(null)}
              hasBottomSpacing={false}
            />
          </Panel>
        </TabLayoutWrapperMainContent>
      </TabLayoutContainer>
    )
  }

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      <TabLayoutWrapperMainContent>
        <Panel
          spacingsSize="small"
          type="onboarding"
          withBackButton={!isReauthorization}
          onBackButtonPress={goToPrevRoute}
          title={isReauthorization ? t('Connect Ambire Ice to sign') : t('Connect Ambire Ice')}
        >
          <AmbireLogoSquare
            style={{ alignSelf: 'center', ...spacings.mbXl }}
            width={96}
            height={96}
            color={theme.primary}
          />
          {isReauthorization && (
            <Text weight="medium" style={spacings.mbSm} fontSize={14}>
              {t(
                'Your request needs your Ambire Ice. Connecting only lets Ambire use it; no accounts are imported. This tab closes when it is done, and you confirm the request on the device. To sign with your Trezor instead, plug it in and choose "Sign with Trezor instead".'
              )}
            </Text>
          )}
          <Text weight="medium" style={spacings.mbSm} fontSize={14}>
            {t(
              '1. Plug in your Ambire Ice with a USB cable, unlock it and turn the airgap switch off.'
            )}
          </Text>
          <Text weight="medium" style={spacings.mbSm} fontSize={14}>
            {t('2. Close Trezor Suite and other wallet apps that might be using your Ambire Ice.')}
          </Text>
          <Text weight="medium" fontSize={14} style={spacings.mbXl}>
            {t(
              '3. The first time, confirm the pairing on the device and type the 6-digit code it shows. After that, the device only asks you to allow the connection.'
            )}
          </Text>
          {status === 'awaitingCode' ? (
            <>
              <Input
                label={t('Pairing code shown on your Ambire Ice')}
                value={pairingCode}
                onChangeText={setPairingCode}
                onSubmitEditing={onSubmitPairingCode}
                maxLength={PAIRING_CODE_LENGTH}
                keyboardType="number-pad"
                autoFocus
              />
              <Button
                text={t('Pair')}
                disabled={pairingCode.trim().length !== PAIRING_CODE_LENGTH}
                onPress={onSubmitPairingCode}
                hasBottomSpacing={false}
              />
            </>
          ) : (
            <>
              <Button
                text={connectButtonTexts[status]}
                disabled={isBusy}
                onPress={onPressConnect}
              />
              <Button
                type="secondary"
                text={t('Pair again')}
                disabled={isBusy}
                onPress={onPressPairAgain}
                hasBottomSpacing={!isReauthorization}
              />
              {isReauthorization && (
                <Button
                  type="ghost"
                  text={t('Sign with Trezor instead')}
                  disabled={isBusy}
                  onPress={onPressSignWithTrezor}
                  hasBottomSpacing={false}
                />
              )}
            </>
          )}
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(AmbireIceConnectScreen)
