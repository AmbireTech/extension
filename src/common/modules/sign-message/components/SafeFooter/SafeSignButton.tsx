import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleProp, ViewStyle } from 'react-native'

import Button from '@common/components/Button'
import HoldToProceedButton, {
  HoldToProceedButtonProps
} from '@common/components/HoldToProceedButton'

type Props = {
  /** Whether pressing it signs right away, instead of showing the owners to sign with */
  isSingle: boolean
  areSignersShown: boolean
  isSignDisabled: boolean
  /** Replaces the label while the message can't be signed yet */
  notReadyButtonText: string | null
  shouldHoldToProceed: boolean
  holdToProceedButtonType: HoldToProceedButtonProps['buttonType']
  /** Changes whenever the warnings change, so that a hold has to start over */
  holdToProceedKey: string
  onPress: () => void
  style?: StyleProp<ViewStyle>
}

const SafeSignButton = ({
  isSingle,
  areSignersShown,
  isSignDisabled,
  notReadyButtonText,
  shouldHoldToProceed,
  holdToProceedButtonType,
  holdToProceedKey,
  onPress,
  style
}: Props) => {
  const { t } = useTranslation()

  const text = useMemo(() => {
    if (areSignersShown) return t('Close signing')
    if (notReadyButtonText) return notReadyButtonText
    if (shouldHoldToProceed) return isSingle ? t('Hold to sign') : t('Hold to proceed')

    return isSingle ? t('Sign') : t('Begin signing')
  }, [areSignersShown, notReadyButtonText, shouldHoldToProceed, isSingle, t])

  if (shouldHoldToProceed)
    return (
      <HoldToProceedButton
        // Starts the hold over when the warnings change, so it never signs with an outdated action
        key={holdToProceedKey}
        size="large"
        text={text}
        buttonType={holdToProceedButtonType}
        disabled={isSignDisabled}
        onHoldComplete={onPress}
        style={style}
      />
    )

  return (
    <Button
      key={areSignersShown ? 'close-signing' : 'begin-signing'}
      size="large"
      type="primary"
      hasBottomSpacing={false}
      // The list of owners can always be closed
      disabled={isSignDisabled && !areSignersShown}
      onPress={onPress}
      text={text}
      style={style}
    />
  )
}

export default React.memo(SafeSignButton)
