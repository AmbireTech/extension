import React, { FC, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'

import { normalizeConfirmationPhraseInput } from '@ambire-common/libs/safeguards/extremeSwapLoss'
import getInputStyles, {
  INPUT_BORDER_WIDTH,
  INPUT_WRAPPER_HEIGHT
} from '@common/components/Input/styles'
import Text, { TEXT_TYPES } from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING } from '@common/styles/spacings'
import common, { getPillRadius } from '@common/styles/utils/common'

const INPUT_FONT_SIZE = TEXT_TYPES.body.fontSize
const INPUT_LINE_HEIGHT = TEXT_TYPES.body.lineHeight
const INPUT_VERTICAL_PADDING =
  (INPUT_WRAPPER_HEIGHT - INPUT_LINE_HEIGHT - INPUT_BORDER_WIDTH * 2) / 2

type Props = {
  expectedConfirmationPhrase: string
  onValidationChange: (isValid: boolean) => void
}

const ExtremeSwapConfirmationField: FC<Props> = ({
  expectedConfirmationPhrase,
  onValidationChange
}) => {
  const { theme, styles } = useTheme(getInputStyles)
  const { t } = useTranslation()
  const [confirmationPhraseInput, setConfirmationPhraseInput] = useState('')

  const inputStyle = useMemo(
    () =>
      ({
        ...StyleSheet.flatten([common.fullWidth, styles.input, styles.nativeInput]),
        height: INPUT_WRAPPER_HEIGHT,
        borderRadius: getPillRadius(INPUT_WRAPPER_HEIGHT),
        fontSize: INPUT_FONT_SIZE,
        lineHeight: `${INPUT_LINE_HEIGHT}px`,
        paddingTop: INPUT_VERTICAL_PADDING,
        paddingBottom: INPUT_VERTICAL_PADDING,
        paddingLeft: SPACING,
        paddingRight: SPACING,
        borderWidth: INPUT_BORDER_WIDTH,
        borderStyle: 'solid',
        borderColor: theme.fieldBorder,
        backgroundColor: theme.primaryBackground,
        color: theme.primaryText,
        outline: 'none',
        boxSizing: 'border-box'
      }) as React.CSSProperties,
    [
      styles.input,
      styles.nativeInput,
      theme.fieldBorder,
      theme.primaryText,
      theme.primaryBackground
    ]
  )

  useEffect(() => {
    const isValid =
      normalizeConfirmationPhraseInput(confirmationPhraseInput) ===
      normalizeConfirmationPhraseInput(expectedConfirmationPhrase)

    onValidationChange(isValid)
  }, [confirmationPhraseInput, expectedConfirmationPhrase, onValidationChange])

  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setConfirmationPhraseInput(event.target.value)
  }, [])

  return (
    <View style={spacings.mtLg}>
      <Text type="label" appearance="errorText" style={spacings.mbTy}>
        {t('Type "{{phrase}}" to proceed:', { phrase: expectedConfirmationPhrase })}
      </Text>
      <input
        type="text"
        value={confirmationPhraseInput}
        onChange={handleChange}
        placeholder={t('Type "{{phrase}}" to proceed', { phrase: expectedConfirmationPhrase })}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        data-testid="extreme-swap-confirmation-input"
        style={inputStyle}
      />
    </View>
  )
}

export default React.memo(ExtremeSwapConfirmationField)
