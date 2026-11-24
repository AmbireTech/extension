import React, { useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Input from '@common/components/Input'
import InputPassword from '@common/components/InputPassword'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

type Props = {
  isBusy: boolean
  onSubmit: (deviceId: string, password: string) => void
}

// The input shows its info label at 10px, too small for the time left, which the user must notice
const CODE_STATUS_STYLE = { fontSize: 12 }

/**
 * Asks for the device ID of the Lattice1 and the password Ambire pairs with. The controller
 * only derives the session key from the password, it never keeps it. Errors are shown by the
 * parent, as none of them is about a field: the Lattice1 is locked, can't be reached, etc.
 */
const LatticeCredentialsForm = ({ isBusy, onSubmit }: Props) => {
  const { t } = useTranslation()

  const [deviceId, setDeviceId] = useState('')
  const [password, setPassword] = useState('')
  const canSubmit = !isBusy && !!deviceId.trim() && !!password

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return

    onSubmit(deviceId, password)
  }, [canSubmit, onSubmit, deviceId, password])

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
        bottomLabelStyle={CODE_STATUS_STYLE}
        testID="lattice-device-id"
      />
      <InputPassword
        label={t('Password')}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={handleSubmit}
        info={t(
          'This is the password you chose for connecting your Lattice1 to Ambire, not the PIN of your Lattice1. Connected before? Use the same password, usually no code is needed then. Connecting for the first time? Choose a new password and keep it, as you will need it to connect again.'
        )}
        bottomLabelStyle={CODE_STATUS_STYLE}
        testID="lattice-password"
      />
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
