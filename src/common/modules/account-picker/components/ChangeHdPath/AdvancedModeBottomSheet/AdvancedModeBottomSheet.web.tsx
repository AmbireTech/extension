import React, { FC, useCallback, useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'

import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button, { BUTTON_HEIGHT } from '@common/components/Button'
import NumberInput from '@common/components/NumberInput'
import { SelectValue } from '@common/components/Select/types'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings, { BLOCK_GAP, FIELD_LABEL_GAP, GROUP_GAP, ITEM_GAP } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import { FormData, Props } from './types'

const SHEET_STYLE = { maxWidth: 624 }
const OPTIONS_STYLE = { marginBottom: BLOCK_GAP }
// The label and the hint of the options, like a field's: 6 from the row and 16 in
const OPTIONS_LABEL_STYLE = { ...spacings.ph, marginBottom: FIELD_LABEL_GAP }
const OPTIONS_HINT_STYLE = { ...spacings.ph, marginTop: FIELD_LABEL_GAP }
// The last field is 24 from its button, which starts a new group
const PAGE_FIELD_STYLE = { marginBottom: GROUP_GAP }

const CustomHDPathBottomSheet: FC<Props> = ({
  sheetRef,
  closeBottomSheet,
  onConfirm,
  disabled,
  page,
  options,
  value
}) => {
  const { theme } = useTheme()
  const { t } = useTranslation()
  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormData>({
    mode: 'onSubmit',
    defaultValues: {
      startIndex: String(page || 1),
      selectedOption: value
    }
  })

  const selectedOption = (watch('selectedOption') as SelectValue) || value

  useEffect(() => {
    setValue('startIndex', String(page || 1))
  }, [page, setValue])

  const closeBottomSheetWrapped = useCallback(() => {
    closeBottomSheet()
  }, [closeBottomSheet])

  const onSubmit = useCallback(
    (data: FormData) => {
      const parsed = parseInt(data.startIndex, 10)
      onConfirm(selectedOption, parsed)
      closeBottomSheetWrapped()
    },
    [closeBottomSheetWrapped, onConfirm, selectedOption]
  )

  const handleOptionPress = useCallback(
    (option: SelectValue) => {
      setValue('selectedOption', option)
    },
    [setValue]
  )

  return (
    <BottomSheet
      type="modal"
      id="custom-hd-path"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheetWrapped}
      style={SHEET_STYLE}
    >
      <SheetHeaderRow>
        <Text fontSize={20} weight="semiBold">
          {t('Custom address HD path')}
        </Text>
      </SheetHeaderRow>
      <View style={OPTIONS_STYLE}>
        <Text fontSize={14} appearance="secondaryText" style={OPTIONS_LABEL_STYLE}>
          {t('Select HD path')}
        </Text>
        <View
          style={[
            flexbox.directionRow,
            flexbox.wrap,
            // A fixed gap rather than space-between, which would push two options
            // apart to the opposite edges of the sheet
            { columnGap: ITEM_GAP, rowGap: ITEM_GAP }
          ]}
        >
          {options.map((option) => {
            const isActive = selectedOption.value === option.value
            return (
              <Pressable
                testID={`hd-path-option-${option.label.toLocaleLowerCase().split(' ').join('-')}`}
                key={option.value}
                onPress={() => handleOptionPress(option)}
                disabled={disabled}
                style={({ hovered }: any) => [
                  flexbox.center,
                  flexbox.directionRow,
                  { borderRadius: getPillRadius(BUTTON_HEIGHT) },
                  { width: options.length > 3 ? 136 : 168, height: BUTTON_HEIGHT },
                  {
                    borderWidth: 1,
                    borderColor: theme.primaryBorder,
                    backgroundColor: 'transparent'
                  },
                  (!!hovered || isActive) && {
                    backgroundColor: theme.tertiaryBackground,
                    borderColor: theme.neutral400
                  }
                ]}
              >
                <Text fontSize={14} weight="medium">
                  {option.label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {!!options.find((o) => o.value === selectedOption.value)?.description && (
          <Text fontSize={14} appearance="secondaryText" style={OPTIONS_HINT_STYLE}>
            {options.find((o) => o.value === selectedOption.value)?.description}
          </Text>
        )}
      </View>
      <Controller
        control={control}
        name="startIndex"
        rules={{
          required: true,
          validate: (v) => {
            const parsed = parseInt(v, 10)
            return (parsed >= 1 && parsed <= 1000) || 'Must be between 1 and 1000'
          }
        }}
        render={({ field: { value, onChange } }) => (
          <NumberInput
            testID="hd-path-start-index-input"
            label={t('Enter a page number to jump to')}
            value={value}
            onChangeText={onChange}
            backgroundColor={theme.secondaryBackground}
            error={errors.startIndex && errors.startIndex.message}
            containerStyle={PAGE_FIELD_STYLE}
          />
        )}
      />
      <Button
        testID="hd-path-confirm-btn"
        hasBottomSpacing={false}
        text={t('Confirm')}
        onPress={handleSubmit(onSubmit)}
      />
    </BottomSheet>
  )
}

export default React.memo(CustomHDPathBottomSheet)
