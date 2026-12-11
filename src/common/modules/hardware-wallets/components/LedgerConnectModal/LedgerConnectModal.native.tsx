import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'

import { normalizeLedgerMessage } from '@ambire-common/libs/ledger/ledger'
import LedgerLetterIconFilled from '@common/assets/svg/LedgerLetterIconFilled'
import Banner from '@common/components/Banner'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import MultistateToggleButton from '@common/components/MultistateToggleButton'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { isAndroid } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import useLedgerDeviceDiscovery, {
  LedgerDiscoveredDevice,
  LedgerTransportType
} from '@mobile/modules/hardware-wallet/hooks/useLedgerDeviceDiscovery'
import ledgerTransportService from '@mobile/services/ledger/ledgerTransportService'

type Props = {
  isVisible: boolean
  handleClose?: () => void
  handleOnConnect?: () => void
  // Web-only affordance (HID re-authorize hint); accepted for a shared interface
  // with the web modal, unused on mobile.
  displayOptionToAuthorize?: boolean
  // Picks a device to install an app on (it stays on its home screen) instead of
  // connecting to the Ethereum app
  onSelectDeviceForAppInstall?: (device: LedgerDiscoveredDevice) => void
}

const LedgerConnectModal = ({
  isVisible,
  handleClose = () => {},
  handleOnConnect,
  onSelectDeviceForAppInstall
}: Props) => {
  const { ref, open, close } = useSheetRef()
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { theme } = useTheme()
  const [tab, setTab] = useState<LedgerTransportType>('ble')
  const [isConnecting, setIsConnecting] = useState(false)

  const onDiscoveryError = useCallback(
    (message: string) => addToast(message, { type: 'error' }),
    [addToast]
  )

  const {
    devices,
    isScanning,
    needsBlePermission,
    bluetoothOn,
    hasScanned,
    scanViaBluetooth,
    rescan
  } = useLedgerDeviceDiscovery({
    transport: tab,
    isActive: isVisible && !isConnecting,
    onError: onDiscoveryError
  })

  useEffect(() => {
    if (isVisible) open()
    else close()
  }, [open, close, isVisible])

  const handleSelectDevice = useCallback(
    async (device: LedgerDiscoveredDevice) => {
      if (onSelectDeviceForAppInstall) {
        onSelectDeviceForAppInstall(device)
        return
      }

      setIsConnecting(true)
      try {
        await ledgerTransportService.connectAndProbe(device)
        addToast(t('Ledger connected'), { type: 'success' })
        if (handleOnConnect) handleOnConnect()
      } catch (e: any) {
        playHaptic('error')
        addToast(normalizeLedgerMessage(e?.message), { type: 'error' })
      } finally {
        setIsConnecting(false)
      }
    },
    [addToast, handleOnConnect, onSelectDeviceForAppInstall, t]
  )

  const isUsbTab = tab === 'usb'

  const stepTwoText = useMemo(() => {
    if (onSelectDeviceForAppInstall) {
      return isUsbTab
        ? t('2. Stay on its home screen and connect it with a USB cable.')
        : t('2. Stay on its home screen, with no app open.')
    }

    return isUsbTab
      ? t('2. Open the Ethereum app and connect it with a USB cable.')
      : t('2. Open the Ethereum app on the device.')
  }, [isUsbTab, onSelectDeviceForAppInstall, t])

  return (
    <BottomSheet
      id="ledger-connect-modal"
      sheetRef={ref}
      closeBottomSheet={handleClose}
      onClosed={handleClose}
      autoOpen={isVisible}
      withBackdropBlur={false}
    >
      <ModalHeader title={t('Connect Ledger')} handleClose={handleClose} />

      <LedgerLetterIconFilled
        style={{ alignSelf: 'center', marginBottom: 24 }}
        width={72}
        height={72}
      />

      <Text weight="regular" style={spacings.mbTy} fontSize={14}>
        {t('1. Turn on your Ledger and unlock it with your PIN.')}
      </Text>
      <Text weight="regular" style={spacings.mbLg} fontSize={14}>
        {stepTwoText}
      </Text>

      {isAndroid && (
        <MultistateToggleButton
          style={spacings.mbLg}
          states={[
            { text: t('Bluetooth'), callback: () => setTab('ble') },
            { text: t('USB'), callback: () => setTab('usb') }
          ]}
        />
      )}

      {!isUsbTab && bluetoothOn === false && (
        <Banner
          type="error"
          style={spacings.mbLg}
          title={t('Bluetooth is turned off. Please enable it to continue.')}
        />
      )}

      {isConnecting ? (
        <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyCenter]}>
          <Spinner style={{ width: 18, height: 18 }} />
          <Text style={spacings.mlSm} fontSize={14} appearance="secondaryText">
            {t('Connecting to your Ledger')}
          </Text>
        </View>
      ) : (
        <View>
          {devices.length > 0 && (
            <Text style={spacings.mbLg} fontSize={14} appearance="secondaryText">
              {t('Select your Ledger:')}
            </Text>
          )}
          {devices.map((device) => (
            <Button
              key={device.id}
              type="secondary"
              text={device.name}
              onPress={() => handleSelectDevice(device)}
              hasBottomSpacing
              style={{ backgroundColor: theme.neutral400 }}
            />
          ))}
          {isScanning && (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                flexbox.justifyCenter,
                spacings.pvLg
              ]}
            >
              <Spinner style={{ width: 18, height: 18 }} />
              <Text style={spacings.mlSm} fontSize={14} appearance="secondaryText">
                {t('Searching for Ledger devices')}
              </Text>
            </View>
          )}
          {!isScanning && devices.length === 0 && (
            <View style={[flexbox.alignCenter, spacings.pvLg]}>
              <Text fontSize={14} appearance="secondaryText">
                {t('No devices were found')}
              </Text>
            </View>
          )}
          {!isUsbTab && needsBlePermission && (
            <Button
              text={t('Scan via Bluetooth')}
              disabled={!bluetoothOn}
              onPress={scanViaBluetooth}
              hasBottomSpacing={false}
            />
          )}
          {!needsBlePermission && !isScanning && (
            <View style={spacings.ptLg}>
              <Button
                type="secondary"
                text={hasScanned ? t('Rescan') : t('Scan')}
                disabled={!isUsbTab && !bluetoothOn}
                onPress={rescan}
                hasBottomSpacing={false}
              />
            </View>
          )}
        </View>
      )}
    </BottomSheet>
  )
}

export default LedgerConnectModal
