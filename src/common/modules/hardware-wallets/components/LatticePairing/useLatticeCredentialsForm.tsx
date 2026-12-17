import React, { useCallback, useState } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Input from '@common/components/Input'
import InputPassword from '@common/components/InputPassword'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'

import type { LatticeStepParts } from './latticeStepLayout'

type Params = {
  isBusy: boolean
  /** Connects with them, resolving with whether that ended the step, which clears the fields */
  onSubmit: (deviceId: string, password: string) => Promise<boolean>
}

// The input shows its info label at 10px, too small for where to find the device ID and which password to use
const INFO_STYLE = { fontSize: 12 }

/**
 * Asks for the device ID of the Lattice1 and the password Ambire pairs with. The controller
 * only derives the session key from the password, it never keeps it, and the fields are cleared
 * once the step ends. Errors are shown by the steps, as none of them is about a field: the
 * Lattice1 is locked, can't be reached, etc. A hook, not a component, so a screen can place the
 * button apart from the fields without being rendered again from scratch (see `LatticeStepLayout`)
 */
const useLatticeCredentialsForm = ({ isBusy, onSubmit }: Params): LatticeStepParts => {
  const { t } = useTranslation()

  const [deviceId, setDeviceId] = useState('')
  const [password, setPassword] = useState('')
  const canSubmit = !isBusy && !!deviceId.trim() && !!password

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return

    void onSubmit(deviceId, password).then((hasEndedStep) => {
      if (!hasEndedStep) return

      setDeviceId('')
      setPassword('')
    })
  }, [canSubmit, onSubmit, deviceId, password])

  const content = (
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
        // The mobile app pairs under its own name (see `LATTICE_APP_NAME`), so only an earlier
        // connection to the mobile app spares the code, not one to the browser extension
        info={
          isMobile
            ? t(
                'This is the password you chose for connecting your Lattice1 to Ambire, not the PIN of your Lattice1. Connected it to the Ambire mobile app before? Use the same password, usually no code is needed then.'
              )
            : t(
                'This is the password you chose for connecting your Lattice1 to Ambire, not the PIN of your Lattice1. Connected before? Use the same password, usually no code is needed then.'
              )
        }
        bottomLabelStyle={INFO_STYLE}
        testID="lattice-password"
      />
    </View>
  )
  const actions = (
    <Button
      text={isBusy ? t('Connecting...') : t('Connect')}
      disabled={!canSubmit}
      onPress={handleSubmit}
      hasBottomSpacing={false}
      testID="lattice-connect-button"
    />
  )

  return { content, actions }
}

export default useLatticeCredentialsForm
