import React, { useCallback, useState } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import HoverablePressable from '@common/components/HoverablePressable'
import Input from '@common/components/Input'
import InputPassword from '@common/components/InputPassword'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  LATTICE_BASE_URL,
  LATTICE_ERROR_MESSAGES,
  normalizeRelayUrl
} from '@web/modules/hardware-wallet/controllers/LatticeController/latticePairing'

type Props = {
  isBusy: boolean
  /** `relayUrl` is empty for the GridPlus relay */
  onSubmit: (deviceId: string, password: string, relayUrl: string) => void
}

// The input shows its info label at 10px, too small for where to find the device ID and which password to use
const INFO_STYLE = { fontSize: 12 }

/**
 * Asks for the device ID of the Lattice1 and the password Ambire pairs with, and optionally
 * for the address of the user's own relay. The controller only derives the session key from
 * the password, it never keeps it. Errors are shown by the parent, as none of them is about a
 * field: the Lattice1 is locked, can't be reached, etc. Only an invalid relay address is shown
 * on its field, as the user can't connect with it.
 */
const LatticeCredentialsForm = ({ isBusy, onSubmit }: Props) => {
  const { t } = useTranslation()

  const [deviceId, setDeviceId] = useState('')
  const [password, setPassword] = useState('')
  const [isRelayUrlShown, setIsRelayUrlShown] = useState(false)
  const [relayUrl, setRelayUrl] = useState('')
  const isRelayUrlValid = normalizeRelayUrl(relayUrl) !== null
  const canSubmit = !isBusy && !!deviceId.trim() && !!password && isRelayUrlValid

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return

    onSubmit(deviceId, password, relayUrl)
  }, [canSubmit, onSubmit, deviceId, password, relayUrl])

  const toggleRelayUrl = useCallback(() => {
    playHaptic('selection')
    // A hidden address is never used, so the GridPlus relay is used again
    if (isRelayUrlShown) setRelayUrl('')
    setIsRelayUrlShown(!isRelayUrlShown)
  }, [isRelayUrlShown])

  return (
    <View>
      <Input
        label={t('Device ID')}
        value={deviceId}
        onChangeText={setDeviceId}
        autoFocus
        // The device ID is case-sensitive
        autoCapitalize="none"
        autoCorrect={false}
        info={t(
          'Open "Device ID" on the home screen of your Lattice1. Type it exactly, including capital letters.'
        )}
        bottomLabelStyle={INFO_STYLE}
        testID="lattice-device-id"
      />
      <InputPassword
        label={t('Password')}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={handleSubmit}
        info={t(
          'This is the password you chose for connecting your Lattice1 to Ambire, not the PIN of your Lattice1. Connected before? Use the same password, usually no code is needed then.'
        )}
        bottomLabelStyle={INFO_STYLE}
        testID="lattice-password"
      />
      <HoverablePressable
        onPress={toggleRelayUrl}
        style={[flexbox.alignSelfStart, spacings.mbMd]}
        testID="lattice-relay-url-toggle"
      >
        <Text fontSize={14} appearance="primary" underline>
          {isRelayUrlShown ? t('Use the GridPlus relay') : t('Advanced: use your own relay')}
        </Text>
      </HoverablePressable>
      {isRelayUrlShown && (
        <Input
          label={t('Relay address')}
          value={relayUrl}
          onChangeText={setRelayUrl}
          onSubmitEditing={handleSubmit}
          placeholder={LATTICE_BASE_URL}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          error={isRelayUrlValid ? undefined : t(LATTICE_ERROR_MESSAGES.invalidRelayUrl)}
          info={
            isRelayUrlValid &&
            t(
              'Only enter the address of a relay you run yourself or fully trust, such as your own Lattice Connect. Never use an address someone sent you. A fake relay can show you addresses that are not on your Lattice1.'
            )
          }
          bottomLabelStyle={INFO_STYLE}
          testID="lattice-relay-url"
        />
      )}
      <Button
        text={isBusy ? t('Connecting...') : t('Connect')}
        disabled={!canSubmit}
        onPress={handleSubmit}
        hasBottomSpacing={false}
        testID="lattice-connect-button"
      />
    </View>
  )
}

export default React.memo(LatticeCredentialsForm)
