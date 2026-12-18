import React, { useCallback, useEffect, useRef, useState } from 'react'

import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import InputPassword from '@common/components/InputPassword'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useControllersMiddleware from '@common/hooks/useControllersMiddleware'
import { playHaptic } from '@common/services/haptics'
import eventBus from '@common/services/event/eventBus'
import spacings from '@common/styles/spacings'
import {
  AMBIRE_ICE_PASSPHRASE_PROMPT,
  AmbireIcePassphraseAnswer
} from '@web/modules/hardware-wallet/ambire-ice/passphrasePrompt'

/**
 * Asks for the passphrase of a new session on an Ambire Ice with passphrase protection on.
 * Shown on every open Ambire page when the background asks (`requestAmbireIcePassphrase`), and
 * hidden on all of them once one answered.
 */
const AmbireIcePassphraseSheet = () => {
  const { t } = useTranslation()
  const { isCompactLayout } = useCompactLayout()
  const { dispatch } = useControllersMiddleware()
  const { ref: sheetRef, open, close } = useSheetRef()
  const [passphrase, setPassphrase] = useState('')
  // Whether the background still waits for an answer from the sheet open on this page
  const isAwaitingAnswerRef = useRef(false)

  useEffect(() => {
    const onPrompt = ({ isShown }: { isShown: boolean }) => {
      isAwaitingAnswerRef.current = isShown
      if (!isShown) {
        // Answered on another page, or the request failed
        close()
        return
      }
      setPassphrase('')
      open()
    }

    eventBus.addEventListener(AMBIRE_ICE_PASSPHRASE_PROMPT, onPrompt)
    return () => eventBus.removeEventListener(AMBIRE_ICE_PASSPHRASE_PROMPT, onPrompt)
  }, [close, open])

  const answer = useCallback(
    (passphraseAnswer: AmbireIcePassphraseAnswer | null) => {
      isAwaitingAnswerRef.current = false
      dispatch({ type: 'AMBIRE_ICE_PASSPHRASE_ANSWER', params: { answer: passphraseAnswer } })
      setPassphrase('')
      close()
    },
    [close, dispatch]
  )

  const onContinue = useCallback(() => {
    playHaptic('commit')
    answer({ passphrase })
  }, [answer, passphrase])

  const onEnterOnDevice = useCallback(() => {
    playHaptic('selection')
    answer({ onDevice: true })
  }, [answer])

  // Closing the sheet without an answer cancels, so the request fails now rather than at the
  // background's timeout
  const onClosed = useCallback(() => {
    setPassphrase('')
    if (!isAwaitingAnswerRef.current) return
    answer(null)
  }, [answer])

  return (
    <BottomSheet
      id="ambire-ice-passphrase"
      type={isCompactLayout ? 'bottom-sheet' : 'modal'}
      sheetRef={sheetRef}
      closeBottomSheet={close}
      onClosed={onClosed}
    >
      <SheetHeaderRow style={spacings.mbMd}>
        <Text fontSize={20} weight="medium">
          {t('Enter passphrase')}
        </Text>
      </SheetHeaderRow>
      <Text weight="medium" style={spacings.mbSm} fontSize={14}>
        {t(
          'Your Ambire Ice has passphrase protection on. Each passphrase opens a separate wallet. Leave it empty to open your standard wallet.'
        )}
      </Text>
      <Text weight="medium" style={spacings.mbXl} fontSize={14}>
        {t(
          'Passphrases are case-sensitive and not saved. You enter yours each time you connect the device.'
        )}
      </Text>
      <InputPassword
        label={t('Passphrase')}
        value={passphrase}
        onChangeText={setPassphrase}
        onSubmitEditing={onContinue}
        autoFocus
      />
      <Button text={t('Continue')} onPress={onContinue} />
      <Button
        type="secondary"
        text={t('Enter passphrase on device')}
        onPress={onEnterOnDevice}
        hasBottomSpacing={false}
      />
    </BottomSheet>
  )
}

export default React.memo(AmbireIcePassphraseSheet)
