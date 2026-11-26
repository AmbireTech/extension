import React, { useCallback, useMemo } from 'react'

import {
  BIP44_STANDARD_TESTNET_DERIVATION_TEMPLATE,
  DERIVATION_OPTIONS,
  HD_PATH_TEMPLATE_TYPE
} from '@ambire-common/consts/derivation'
import { IAccountPickerController } from '@ambire-common/interfaces/accountPicker'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import HeaderButton, { getHeaderIconStrokeWidth } from '@common/components/HeaderButton'
import { SelectValue } from '@common/components/Select/types'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { FONT_FAMILIES } from '@common/hooks/useFonts'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

import AdvancedModeBottomSheet from './AdvancedModeBottomSheet'

type Props = {
  disabled?: boolean
  type?: IAccountPickerController['type']
}

const ChangeHdPath: React.FC<Props> = ({ disabled, type }) => {
  const { ref: sheetRef, open: openBottomSheet, close: closeBottomSheet } = useSheetRef()
  const { t } = useTranslation()
  const { theme } = useTheme()
  const {
    state: { hdPathTemplate, pageError, page, derivableHdPathTemplates },
    dispatch: accountPickerDispatch
  } = useController('AccountPickerController')

  const value = useMemo(
    () => DERIVATION_OPTIONS.find((o) => o.value === hdPathTemplate),
    [hdPathTemplate]
  )

  const availableOptions = useMemo(
    () =>
      DERIVATION_OPTIONS.filter((d) => {
        // Popular only for Trezor devices (and the Ambire Ice, which runs Trezor's firmware),
        // skip for all others to prevent confusion
        if (
          type !== 'trezor' &&
          type !== 'ambire' &&
          d.value === BIP44_STANDARD_TESTNET_DERIVATION_TEMPLATE
        )
          return false

        // Wallets that hand over a single account key (QR, NFC) can only browse the
        // paths that branch off it, so the rest would just fail to derive
        if (derivableHdPathTemplates && !derivableHdPathTemplates.includes(d.value)) return false

        return true
      }),
    [type, derivableHdPathTemplates]
  )

  const handleChangeHdPathAndPage = useCallback(
    (selectedHdPathTemplate: SelectValue, page: number) => {
      accountPickerDispatch({
        type: 'method',
        params: {
          method: 'setHDPathTemplateAndPage',
          args: [{ hdPathTemplate: selectedHdPathTemplate.value as HD_PATH_TEMPLATE_TYPE, page }]
        }
      })
    },
    [accountPickerDispatch]
  )

  if (!value) return null // should never happen

  return (
    <>
      {isWeb ? (
        <Button
          testID="change-hd-path-btn"
          size="small"
          type="ghost2"
          onPress={() => openBottomSheet()}
          hasBottomSpacing={false}
          disabled={disabled}
          text={t('Advanced mode')}
          childrenPosition="left"
          textStyle={{ fontSize: 14, fontFamily: FONT_FAMILIES.REGULAR }}
        >
          <SettingsIcon width={20} style={spacings.mrTy} />
        </Button>
      ) : (
        // Icon only on mobile, where it sits in the screen header
        <HeaderButton
          testID="change-hd-path-btn"
          icon={
            <SettingsIcon
              width={22}
              height={22}
              strokeWidth={getHeaderIconStrokeWidth(28, 22)}
              color={theme.primaryText}
            />
          }
          accessibilityLabel={t('Advanced mode')}
          onPress={openBottomSheet}
          disabled={disabled}
        />
      )}

      <AdvancedModeBottomSheet
        sheetRef={sheetRef}
        disabled={!!pageError}
        closeBottomSheet={closeBottomSheet}
        page={page}
        value={value}
        options={availableOptions}
        onConfirm={handleChangeHdPathAndPage}
      />
    </>
  )
}

export default React.memo(ChangeHdPath)
