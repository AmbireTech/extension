import React, { useCallback } from 'react'
import { View } from 'react-native'

import Text from '@common/components/Text'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/**
 * The radius of the word options and the segmented control around them. They are about 42 tall
 * (a 14 text line and 12 above and below), and 44 keeps them full pills on every platform.
 */
export const WORD_OPTIONS_RADIUS = getPillRadius(44)

type Props = {
  option: string
  position: number
  wordIndex: number
  isSelected: boolean
  isCorrect: boolean
  hasSeparator: boolean
  onSelect: (wordIndex: number, option: string) => void
}

const WordOption = ({
  option,
  position,
  wordIndex,
  isSelected,
  isCorrect,
  hasSeparator,
  onSelect
}: Props) => {
  const { theme } = useTheme()
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })

  const handlePress = useCallback(() => {
    if (!isSelected) playHaptic('selection')
    onSelect(wordIndex, option)
  }, [isSelected, onSelect, wordIndex, option])

  const selectedBackgroundColor = isCorrect ? theme.successBackground : theme.errorBackground
  const textAppearance = isCorrect ? 'successText' : 'errorText'

  return (
    <AnimatedPressable
      {...bindAnim}
      testID={`confirm-recovery-phrase-word-${position}-option-${option}`}
      onPress={handlePress}
      style={[
        flexbox.flex1,
        flexbox.alignCenter,
        flexbox.justifyCenter,
        spacings.pvSm,
        { borderRadius: WORD_OPTIONS_RADIUS },
        isSelected && { backgroundColor: selectedBackgroundColor },
        animStyle
      ]}
    >
      <Text fontSize={14} weight="medium" appearance={isSelected ? textAppearance : 'primaryText'}>
        {option}
      </Text>
      {/* Drawn as a view rather than a border, so the divider cannot outlive this subtree */}
      {!!hasSeparator && (
        <View
          style={{
            position: 'absolute',
            top: '25%',
            bottom: '25%',
            right: 0,
            width: 1,
            backgroundColor: theme.secondaryBorder
          }}
        />
      )}
    </AnimatedPressable>
  )
}

export default React.memo(WordOption)
