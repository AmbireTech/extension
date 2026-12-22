import React, { useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'

import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Checkbox from '@common/components/Checkbox'
import Text from '@common/components/Text'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { isFirefoxBuild } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import { TREZOR_SUITE_WEB_URL } from '@common/modules/hardware-wallet/constants/trezor'
import eventBus from '@common/services/event/eventBus'
import { storage } from '@common/services/storage'
import spacings from '@common/styles/spacings'
import { openInTab } from '@common/utils/links'

import {
  DO_NOT_SHOW_TREZOR_SUITE_INFO_STORAGE_KEY,
  TREZOR_SUITE_INFO_PROMPT,
  TrezorSuiteInfoPromptParams
} from './trezorSuiteInfoPrompt'

/**
 * Explains the two ways Trezor Suite connects the Trezor to Ambire: the desktop app, or Trezor
 * Suite Web when the app isn't open. Opened by `ensureTrezorSuiteInfoSeen` on the page that asked.
 */
const TrezorSuiteInfoSheet = () => {
  const { t } = useTranslation()
  const { isCompactLayout } = useCompactLayout()
  const { ref: sheetRef, open, close } = useSheetRef()
  const [doNotShowAgain, setDoNotShowAgain] = useState(false)
  // Answers the request the sheet is open for, once
  const onAnswerRef = useRef<TrezorSuiteInfoPromptParams['onAnswer'] | null>(null)

  const answer = useCallback((shouldContinue: boolean) => {
    const onAnswer = onAnswerRef.current
    onAnswerRef.current = null
    onAnswer?.(shouldContinue)
  }, [])

  useEffect(() => {
    const onPrompt = ({ onAnswer }: TrezorSuiteInfoPromptParams) => {
      // Asked again while open (e.g. Sign pressed twice), so only the latest one goes on
      answer(false)
      onAnswerRef.current = onAnswer
      setDoNotShowAgain(false)
      open()
    }

    eventBus.addEventListener(TREZOR_SUITE_INFO_PROMPT, onPrompt)
    return () => {
      eventBus.removeEventListener(TREZOR_SUITE_INFO_PROMPT, onPrompt)
      answer(false)
    }
  }, [answer, open])

  const onContinue = useCallback(() => {
    if (doNotShowAgain) {
      storage.set(DO_NOT_SHOW_TREZOR_SUITE_INFO_STORAGE_KEY, true).catch((error) => {
        // It only shows again next time
        console.error('Failed to remember not to show the Trezor Suite info again', error)
        captureException(error)
      })
    }
    answer(true)
    close()
  }, [answer, close, doNotShowAgain])

  const openTrezorSuiteWeb = useCallback(() => {
    openInTab({ url: TREZOR_SUITE_WEB_URL }).catch((error) => {
      console.error('Failed to open Trezor Suite Web', error)
      captureException(error)
    })
  }, [])

  // Closing without Continue stops what asked for it
  const onClosed = useCallback(() => answer(false), [answer])

  return (
    <BottomSheet
      id="trezor-suite-info"
      type={isCompactLayout ? 'bottom-sheet' : 'modal'}
      sheetRef={sheetRef}
      closeBottomSheet={close}
      onClosed={onClosed}
      // Stays in view in the small signing window, where the text below may scroll, so the user
      // sees the way out of the sheet showing on every signing before pressing Continue
      FooterComponent={
        <View style={spacings.ptSm}>
          <Checkbox
            label={t("Don't show this again")}
            value={doNotShowAgain}
            onValueChange={setDoNotShowAgain}
            style={spacings.mb}
            testID="trezor-suite-info-do-not-show-again"
          />
          <Button
            text={t('Continue')}
            onPress={onContinue}
            hasBottomSpacing={false}
            testID="trezor-suite-info-continue-button"
          />
        </View>
      }
    >
      <SheetHeaderRow style={spacings.mbMd}>
        <Text type="title">{t('Connecting your Trezor')}</Text>
      </SheetHeaderRow>
      {isFirefoxBuild ? (
        <Text appearance="secondaryText">
          {t(
            'On Firefox, your Trezor connects to Ambire only through the Trezor Suite desktop app. Open it on your computer before you continue, and keep it open.'
          )}
        </Text>
      ) : (
        <>
          <Text appearance="secondaryText" style={spacings.mbLg}>
            {t(
              'Trezor Suite, the official Trezor app, connects your Trezor to Ambire. It works in two ways:'
            )}
          </Text>
          <View style={spacings.mbLg}>
            <Text type="label" style={spacings.mbMi}>
              {t('1. Trezor Suite desktop app (recommended)')}
            </Text>
            <Text appearance="secondaryText">
              {t('Open it on your computer before you continue, and keep it open.')}
            </Text>
          </View>
          <View>
            <Text type="label" style={spacings.mbMi}>
              {t('2. Trezor Suite Web')}
            </Text>
            <Text appearance="secondaryText" style={spacings.mbSm}>
              {t(
                "Without the desktop app, Trezor Suite opens in a new browser window instead. If it's your first time, set it up in a tab first: open Trezor Suite Web, connect your Trezor and enter your PIN (and passphrase, if you use one). Then come back here."
              )}
            </Text>
            <Button
              type="secondary"
              size="small"
              text={t('Open Trezor Suite Web')}
              onPress={openTrezorSuiteWeb}
              hasBottomSpacing={false}
              testID="open-trezor-suite-web-button"
            />
          </View>
        </>
      )}
    </BottomSheet>
  )
}

export default React.memo(TrezorSuiteInfoSheet)
