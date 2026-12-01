import React, { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Input from '@common/components/Input'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import {
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_LIFETIME_MS
} from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'
import spacings from '@common/styles/spacings'

import type { LatticePendingPairing } from '@common/modules/hardware-wallets/controllers/LatticeController'

const SECOND_MS = 1000
// The input shows its info label at 10px, too small for the time left, which the user must notice
const CODE_STATUS_STYLE = { fontSize: 12 }

const getSecondsLeft = (codeShownAt: number | null) => {
  if (!codeShownAt) return 0

  const msLeft = codeShownAt + PAIRING_CODE_LIFETIME_MS - Date.now()
  return Math.max(0, Math.ceil(msLeft / SECOND_MS))
}

/**
 * Seconds until the code shown since `codeShownAt` expires, ticking down. 0 when none is shown.
 * Reads `codeShownAt` once: the form is remounted for each code (see `LatticePairingCodeForm`).
 */
const useSecondsLeft = (codeShownAt: number | null) => {
  const [secondsLeft, setSecondsLeft] = useState(() => getSecondsLeft(codeShownAt))

  useEffect(() => {
    if (!codeShownAt) return

    const interval = setInterval(() => {
      const nextSecondsLeft = getSecondsLeft(codeShownAt)
      setSecondsLeft(nextSecondsLeft)
      if (!nextSecondsLeft) clearInterval(interval)
    }, SECOND_MS)
    return () => clearInterval(interval)
  }, [codeShownAt])

  return secondsLeft
}

type Props = {
  pendingPairing: LatticePendingPairing | null
  /** Whether the parent shows an error, which then tells what to do instead of the code status */
  hasError: boolean
  isBusy: boolean
  onSubmit: (code: string) => void
  onRequestNewCode: () => void
  /** Leaves the code step: cancels a new pairing, or forgets the saved Lattice1 when reconnecting it */
  onLeave: () => void
}

/**
 * Asks for the code the Lattice1 shows, with the time left until it expires. Letters are
 * uppercased, as the Lattice1 shows them. Render it with `key={pendingPairing?.codeShownAt}`,
 * so a new code starts with an empty field and a new countdown. Errors are shown by the parent.
 */
const LatticePairingCodeForm = ({
  pendingPairing,
  hasError,
  isBusy,
  onSubmit,
  onRequestNewCode,
  onLeave
}: Props) => {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const codeShownAt = pendingPairing?.codeShownAt ?? null
  const secondsLeft = useSecondsLeft(codeShownAt)
  const isReconnect = !!pendingPairing?.isReconnect
  const canSubmit = !isBusy && secondsLeft > 0 && code.trim().length === PAIRING_CODE_LENGTH

  const handleChangeCode = useCallback((text: string) => setCode(text.toUpperCase()), [])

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

  return (
    <View>
      <Text fontSize={14} weight="medium" style={spacings.mbLg}>
        {isReconnect
          ? t(
              'Your Lattice1 is no longer connected to Ambire. Enter the code shown on your Lattice1 to connect it again.'
            )
          : t('Enter the code shown on your Lattice1.')}
      </Text>
      <Input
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
      <Button
        text={isBusy ? t('Connecting...') : t('Connect')}
        disabled={!canSubmit}
        onPress={handleSubmit}
        testID="lattice-pairing-code-button"
      />
      <Button
        type="outline"
        text={t('Get a new code')}
        // While a code is shown, the Lattice1 refuses to show another one
        disabled={isBusy || secondsLeft > 0}
        onPress={onRequestNewCode}
        testID="lattice-new-code-button"
      />
      <Button
        type="outline"
        text={isReconnect ? t('Use another Lattice1') : t('Back')}
        disabled={isBusy}
        onPress={onLeave}
        hasBottomSpacing={false}
        testID="lattice-pairing-leave-button"
      />
    </View>
  )
}

export default React.memo(LatticePairingCodeForm)
