import React, { FC, useCallback, useEffect, useState } from 'react'

import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import { useTranslation } from '@common/config/localization'
import MaxPrivacyIsOnBottomSheet from '@common/modules/privacy-setup/components/MaxPrivacyIsOnBottomSheet'
import PrivacyModeIsOnBadge from '@common/modules/privacy-setup/components/PrivacyModeIsOnBadge'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

type Props = {
  selectedTab: PrivacyMode
  privacyMode: PrivacyMode
  isSettingMaxPrivacy: boolean
  /** Turning it off turns on the default privacy */
  setMaxPrivacy: (isEnabled: boolean) => void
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
  privacyMode,
  isSettingMaxPrivacy,
  setMaxPrivacy,
  onConfirmCustom,
  onMaxPrivacyConfirmed
}) => {
  const { t } = useTranslation()
  const {
    ref: maxPrivacyIsOnSheetRef,
    open: openMaxPrivacyIsOnSheet,
    close: closeMaxPrivacyIsOnSheet
  } = useSheetRef()

  // The confirmation opens once the controller says max privacy is on, not when it's asked for.
  // `requested` until the controller starts, as the status is still the old one right after
  // the dispatch, then `started` until it's done
  const [maxPrivacyRequest, setMaxPrivacyRequest] = useState<'none' | 'requested' | 'started'>(
    'none'
  )

  useEffect(() => {
    if (maxPrivacyRequest === 'none') return

    if (privacyMode === 'max') {
      setMaxPrivacyRequest('none')
      openMaxPrivacyIsOnSheet()
      return
    }

    if (isSettingMaxPrivacy) {
      setMaxPrivacyRequest('started')
      return
    }

    // Done without turning it on: the controller shows why
    if (maxPrivacyRequest === 'started') setMaxPrivacyRequest('none')
  }, [isSettingMaxPrivacy, maxPrivacyRequest, openMaxPrivacyIsOnSheet, privacyMode])

  const handleTurnOnDefault = useCallback(() => {
    setMaxPrivacy(false)
  }, [setMaxPrivacy])

  const handleTurnOnMaxPrivacy = useCallback(() => {
    setMaxPrivacyRequest('requested')
    setMaxPrivacy(true)
  }, [setMaxPrivacy])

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
        return <PrivacyModeIsOnBadge text={t('Default is on')} isFullWidth />

      return (
        <Button
          type="primary"
          text={t('Turn on default')}
          onPress={handleTurnOnDefault}
          disabled={isSettingMaxPrivacy}
          hasBottomSpacing={false}
          testID="privacy-turn-on-default-btn"
        />
      )
    }

    if (privacyMode === 'max')
      return <PrivacyModeIsOnBadge text={t('Max privacy is on')} isFullWidth />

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
