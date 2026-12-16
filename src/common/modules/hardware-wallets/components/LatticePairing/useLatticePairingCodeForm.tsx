import React, { useCallback, useState } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Input from '@common/components/Input'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { PAIRING_CODE_LENGTH } from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'
import spacings from '@common/styles/spacings'

import type { LatticePendingPairing } from '@common/modules/hardware-wallets/controllers/LatticeController'

import { LATTICE_SECONDARY_BUTTON_TYPE, LatticeStepParts } from './latticeStepLayout'
import usePairingCodeSecondsLeft from './usePairingCodeSecondsLeft'

// The input shows its info label at 10px, too small for the time left, which the user must notice
const CODE_STATUS_STYLE = { fontSize: 12 }

type Params = {
  /** The pairing waiting for a code, or null when the code step isn't shown */
  pendingPairing: LatticePendingPairing | null
  /** Whether the steps show an error, which then tells what to do instead of the code status */
  hasError: boolean
  isBusy: boolean
  onSubmit: (code: string) => void
  onRequestNewCode: () => void
  /** Leaves the code step: cancels a new pairing, or forgets the saved Lattice1 when reconnecting it */
  onLeave: () => void
}

/**
 * Asks for the code the Lattice1 shows, with the time left until it expires. Letters are
 * uppercased, as the Lattice1 shows them. Each new code starts with an empty field and a new
 * countdown. Errors are shown by the steps. A hook, not a component, so a screen can place the
 * buttons apart from the field without being rendered again from scratch (see `LatticeStepLayout`)
 */
const useLatticePairingCodeForm = ({
  pendingPairing,
  hasError,
  isBusy,
  onSubmit,
  onRequestNewCode,
  onLeave
}: Params): LatticeStepParts => {
  const { t } = useTranslation()
  const codeShownAt = pendingPairing?.codeShownAt ?? null
  // Kept with the code it was typed for, so a new code starts with an empty field
  const [typedCode, setTypedCode] = useState({ codeShownAt, code: '' })
  const code = typedCode.codeShownAt === codeShownAt ? typedCode.code : ''
  const secondsLeft = usePairingCodeSecondsLeft(codeShownAt)
  const isReconnect = !!pendingPairing?.isReconnect
  const canSubmit = !isBusy && secondsLeft > 0 && code.trim().length === PAIRING_CODE_LENGTH

  const handleChangeCode = useCallback(
    (text: string) => setTypedCode({ codeShownAt, code: text.toUpperCase() }),
    [codeShownAt]
  )

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return

    onSubmit(code)
  }, [canSubmit, onSubmit, code])

  const getCodeStatus = () => {
    if (secondsLeft > 0) {
      return t('The code expires in {{seconds}} seconds.', { seconds: secondsLeft })
    }
    // After a failed code, the error already tells to get a new one
    if (hasError) return null

    return t('The code has expired. Get a new code to continue.')
  }
  const codeStatus = getCodeStatus()

  const content = (
    <View>
      <Text fontSize={14} weight="medium" style={spacings.mbLg}>
        {isReconnect
          ? t(
              'Your Lattice1 is no longer connected to Ambire. Enter the code shown on your Lattice1 to connect it again.'
            )
          : t('Enter the code shown on your Lattice1.')}
      </Text>
      <Input
        // Focused again for each new code
        key={codeShownAt ?? 'no-code'}
        label={t('Pairing code')}
        value={code}
        onChangeText={handleChangeCode}
        onSubmitEditing={handleSubmit}
        autoFocus
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={PAIRING_CODE_LENGTH}
        info={codeStatus ?? undefined}
        bottomLabelStyle={CODE_STATUS_STYLE}
        testID="lattice-pairing-code"
      />
    </View>
  )
  const actions = (
    <View>
      <Button
        text={isBusy ? t('Connecting...') : t('Connect')}
        disabled={!canSubmit}
        onPress={handleSubmit}
        testID="lattice-pairing-code-button"
      />
      <Button
        type={LATTICE_SECONDARY_BUTTON_TYPE}
        text={t('Get a new code')}
        // While a code is shown, the Lattice1 refuses to show another one
        disabled={isBusy || secondsLeft > 0}
        onPress={onRequestNewCode}
        testID="lattice-new-code-button"
      />
      <Button
        type={LATTICE_SECONDARY_BUTTON_TYPE}
        // Not "Back", which the screen's header already has to leave the screen: this goes back
        // to the device ID and password
        text={isReconnect ? t('Use another Lattice1') : t('Change device ID')}
        disabled={isBusy}
        onPress={onLeave}
        hasBottomSpacing={false}
        testID="lattice-pairing-leave-button"
      />
    </View>
  )

  return { content, actions }
}

export default useLatticePairingCodeForm
