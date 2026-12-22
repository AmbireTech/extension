import React, { FC, useCallback, useEffect, useMemo, useRef } from 'react'
import { View } from 'react-native'

import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import usePrevious from '@common/hooks/usePrevious'
import MaxPrivacyIsOnBottomSheet from '@common/modules/privacy-setup/components/MaxPrivacyIsOnBottomSheet'
import PrivacyModeIsOnBadge from '@common/modules/privacy-setup/components/PrivacyModeIsOnBadge'
import usePrivacyMode, {
  useMaxPrivacyExceptions
} from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import useSetMaxPrivacy from '@common/modules/privacy-setup/hooks/useSetMaxPrivacy'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import text from '@common/styles/utils/text'

type Props = {
  selectedTab: PrivacyMode
  /** The button of the custom tab, which turns nothing on, as each option applies right away */
  onConfirmCustom?: () => void
  /** Called once the user closes the confirmation that max privacy is on */
  onMaxPrivacyConfirmed?: () => void
}

/**
 * Turns on the privacy mode of the selected tab, or says that it is on. The custom tab has
 * nothing to turn on, so it has only the button the screen asks for.
 */
const PrivacySetupFooter: FC<Props> = ({
  selectedTab,
  onConfirmCustom,
  onMaxPrivacyConfirmed
}) => {
  const { t } = useTranslation()
  const privacyMode = usePrivacyMode()
  const { count: exceptionCount } = useMaxPrivacyExceptions()
  const { setMaxPrivacy, isSettingMaxPrivacy } = useSetMaxPrivacy()
  const {
    ref: maxPrivacyIsOnSheetRef,
    open: openMaxPrivacyIsOnSheet,
    close: closeMaxPrivacyIsOnSheet
  } = useSheetRef()

  // The confirmation opens once the controller says max privacy is on, not when it's asked for
  const isMaxPrivacyRequestedRef = useRef(false)
  const wasSettingMaxPrivacy = usePrevious<boolean>(isSettingMaxPrivacy)

  useEffect(() => {
    if (!isMaxPrivacyRequestedRef.current) return

    if (privacyMode === 'max') {
      isMaxPrivacyRequestedRef.current = false
      playHaptic('success')
      openMaxPrivacyIsOnSheet()
      return
    }

    // Done without turning it on: the controller shows why. Only once it was running, as the
    // status is still the old one right after the dispatch
    if (wasSettingMaxPrivacy && !isSettingMaxPrivacy) isMaxPrivacyRequestedRef.current = false
  }, [isSettingMaxPrivacy, openMaxPrivacyIsOnSheet, privacyMode, wasSettingMaxPrivacy])

  const handleTurnOnDefault = useCallback(() => {
    setMaxPrivacy(false)
  }, [setMaxPrivacy])

  const handleTurnOnMaxPrivacy = useCallback(() => {
    isMaxPrivacyRequestedRef.current = true
    setMaxPrivacy(true)
  }, [setMaxPrivacy])

  const maxPrivacyIsOnText = useMemo(() => {
    if (!exceptionCount) return t('Max privacy is on')
    if (exceptionCount === 1) return t('Max privacy is on, with 1 exception')

    return t('Max privacy is on, with {{count}} exceptions', { count: exceptionCount })
  }, [exceptionCount, t])

  // Turning on the default turns off the exceptions too, as every feature goes back to its default
  const turnOnDefaultNote = useMemo(() => {
    if (privacyMode !== 'max') return undefined
    if (!exceptionCount) return t('Turns off Max privacy')
    if (exceptionCount === 1) return t('Turns off Max privacy and its exception')

    return t('Turns off Max privacy and its {{count}} exceptions', { count: exceptionCount })
  }, [exceptionCount, privacyMode, t])

  const renderFooter = () => {
    if (selectedTab === 'custom') {
      if (!onConfirmCustom) return null

      return (
        <Button
          type="primary"
          text={t('Confirm and go back')}
          onPress={onConfirmCustom}
          hasBottomSpacing={false}
          testID="privacy-confirm-custom-btn"
        />
      )
    }

    if (selectedTab === 'default') {
      if (privacyMode === 'default')
        return <PrivacyModeIsOnBadge text={t('Default is on')} />

      return (
        <View>
          <Button
            type="primary"
            text={t('Turn on default')}
            onPress={handleTurnOnDefault}
            disabled={isSettingMaxPrivacy}
            hasBottomSpacing={false}
            testID="privacy-turn-on-default-btn"
          />
          {!!turnOnDefaultNote && (
            <Text
              fontSize={12}
              appearance="secondaryText"
              style={[spacings.mtTy, text.center]}
              testID="privacy-turn-on-default-note"
            >
              {turnOnDefaultNote}
            </Text>
          )}
        </View>
      )
    }

    if (privacyMode === 'max') return <PrivacyModeIsOnBadge text={maxPrivacyIsOnText} />

    return (
      <Button
        type="primary"
        text={t('Turn on max privacy')}
        onPress={handleTurnOnMaxPrivacy}
        disabled={isSettingMaxPrivacy}
        hasBottomSpacing={false}
        testID="privacy-turn-on-max-btn"
      />
    )
  }

  return (
    <>
      {renderFooter()}
      <MaxPrivacyIsOnBottomSheet
        sheetRef={maxPrivacyIsOnSheetRef}
        closeBottomSheet={closeMaxPrivacyIsOnSheet}
        onClosed={onMaxPrivacyConfirmed}
      />
    </>
  )
}

export default React.memo(PrivacySetupFooter)
