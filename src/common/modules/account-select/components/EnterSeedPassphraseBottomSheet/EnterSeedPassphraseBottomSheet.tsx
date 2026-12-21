import React, { useCallback, useState } from 'react'
import { View } from 'react-native'

import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import ButtonWithLoader from '@common/components/ButtonWithLoader/ButtonWithLoader'
import InputPassword from '@common/components/InputPassword'
import PassphraseBadge from '@common/components/PassphraseBadge'
import PassphraseToggle from '@common/components/PassphraseToggle'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { NO_AUTOFILL_PROPS } from '@common/constants/textInput'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  seed: { id: string; label: string; passphraseLabel?: string }
  /** Shown next to the phrase name, when set */
  accountsCount?: number
  /** What the passphrase is needed for. Defaults to adding accounts */
  description?: string
  /**
   * Runs the action the passphrase is needed for, which checks it. Resolves with whether it was
   * wrong, to show inline. Reports its own failures, after which the sheet closes.
   */
  onSubmit: (params: { seedPassphrase: string; shouldSavePassphrase: boolean }) => Promise<boolean>
  /** Called once the closing animation ends, so the caller can unmount the sheet */
  onClosed: () => void
}

/**
 * Asks for the passphrase of a saved recovery phrase whose passphrase isn't saved, before adding
 * accounts from it. Opens itself on mount and closes itself once the action is done.
 */
const EnterSeedPassphraseBottomSheet = ({
  seed,
  accountsCount,
  description,
  onSubmit,
  onClosed
}: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { ref: sheetRef, close } = useSheetRef()
  const [passphrase, setPassphrase] = useState('')
  const [shouldSavePassphrase, setShouldSavePassphrase] = useState(false)
  const [isWrongPassphrase, setIsWrongPassphrase] = useState(false)
  const [isChecking, setIsChecking] = useState(false)

  const toggleShouldSavePassphrase = useCallback(() => setShouldSavePassphrase((prev) => !prev), [])

  // The action the passphrase is entered for can't be called back once sent, so the sheet stays
  // open until it settles
  const handleClose = useCallback(() => {
    if (isChecking) return

    close()
  }, [close, isChecking])

  const handleChangePassphrase = useCallback((value: string) => {
    setPassphrase(value)
    setIsWrongPassphrase(false)
  }, [])

  const handleContinue = useCallback(async () => {
    if (!passphrase || isChecking) return

    setIsChecking(true)
    try {
      const isWrong = await onSubmit({ seedPassphrase: passphrase, shouldSavePassphrase })
      if (isWrong) {
        setIsWrongPassphrase(true)
        return
      }

      close()
    } finally {
      setIsChecking(false)
    }
  }, [close, isChecking, onSubmit, passphrase, shouldSavePassphrase])

  return (
    <BottomSheet
      id="enter-seed-passphrase"
      sheetRef={sheetRef}
      closeBottomSheet={handleClose}
      shouldBeClosableOnDrag={!isChecking}
      onClosed={onClosed}
      autoOpen
      HeaderComponent={<ModalHeader handleClose={handleClose} title={t('Enter passphrase')} />}
      FooterComponent={
        <ButtonWithLoader
          type="primary"
          text={isChecking ? '' : t('Continue')}
          onPress={handleContinue}
          disabled={!passphrase || isChecking || isWrongPassphrase}
          isLoading={isChecking}
          testID="enter-seed-passphrase-continue-button"
        />
      }
    >
      <Text fontSize={14} appearance="secondaryText" style={spacings.mb}>
        {description ?? t('To add accounts from this recovery phrase, enter its passphrase.')}
      </Text>
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          spacings.ph,
          spacings.pvSm,
          spacings.mb,
          { borderRadius: BORDER_RADIUS_CARD, backgroundColor: theme.secondaryBackground }
        ]}
      >
        <View style={[flexbox.flex1, flexbox.alignStart]}>
          <Text fontSize={14} weight="semiBold" numberOfLines={1} style={spacings.mbMi}>
            {seed.label}
          </Text>
          <PassphraseBadge passphraseLabel={seed.passphraseLabel} />
        </View>
        {accountsCount !== undefined && (
          <Text fontSize={12} appearance="secondaryText" style={spacings.mlSm}>
            {t('{{count}} account{{s}}', {
              count: accountsCount,
              s: accountsCount === 1 ? '' : 's'
            })}
          </Text>
        )}
      </View>
      <InputPassword
        {...NO_AUTOFILL_PROPS}
        label={t('Passphrase')}
        value={passphrase}
        onChangeText={handleChangePassphrase}
        onSubmitEditing={handleContinue}
        placeholder={t('Enter passphrase')}
        error={isWrongPassphrase ? t('Wrong passphrase.') : undefined}
        autoFocus
        testID="enter-seed-passphrase-input"
      />
      <PassphraseToggle
        testID="enter-seed-passphrase-save-toggle"
        title={t('Save passphrase')}
        description={t("You won't be asked for it next time you add accounts.")}
        isOn={shouldSavePassphrase}
        onToggle={toggleShouldSavePassphrase}
        // A card inside the sheet, so grey rather than the page's white
        style={{ ...spacings.mbLg, backgroundColor: theme.secondaryBackground }}
      />
    </BottomSheet>
  )
}

export default React.memo(EnterSeedPassphraseBottomSheet)
