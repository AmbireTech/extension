import React, { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TextLayoutEventData,
  View,
  ViewStyle
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Button, { Props as ButtonProps } from '@common/components/Button'
import getButtonStyles from '@common/components/Button/styles'
import HoldToProceedButton, {
  HoldToProceedButtonProps
} from '@common/components/HoldToProceedButton'
import useTheme from '@common/hooks/useTheme'
import RejectRequestButton from '@common/modules/action-requests/components/RejectRequestButton'
import getFeeFooterContainerStyle from '@common/modules/sign-account-op/components/Footer/getFeeFooterContainerStyle'
import { playHaptic } from '@common/services/haptics'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import { ACTION_FOOTER_TEST_IDS } from './testIDs'

// As wide as the resolve button's text, which is inset by the button's padding and border
const RESOLVE_TEXT_MEASURE_STYLE: ViewStyle = {
  ...StyleSheet.absoluteFill,
  ...spacings.phXl,
  borderWidth: 1,
  borderColor: 'transparent',
  opacity: 0
}

type Props = {
  onReject?: () => void
  onResolve: () => void
  rejectButtonText?: string
  resolveButtonText?: string
  /** Shown instead of `resolveButtonText` when that doesn't fit on one row */
  resolveButtonShortText?: string
  resolveDisabled?: boolean
  resolveType?: ButtonProps['type']
  rejectButtonTestID?: string
  resolveButtonTestID?: string
  /**
   * Turns Reject into a button that can also clear the app's whole queue or silence it.
   */
  withRejectOptions?: boolean
  /** Title of the reject options sheet, e.g. "Cancel connection". Needed with `withRejectOptions`. */
  rejectOptionsTitle?: string
  /** How the plain rejection reads as an option, e.g. "Cancel this connection". */
  rejectOptionText?: string
  /** Optional custom node to replace the default resolve button */
  resolveNode?: React.ReactNode
  /**
   * Replaces the resolve button with a hold-to-proceed one, so the request can't be approved by
   * accident - e.g. when the scam checker flags the app behind it
   */
  holdToProceed?: Pick<HoldToProceedButtonProps, 'text' | 'completeText' | 'buttonType'>
  /**
   * Plays the commit haptic when resolving. Off when resolving starts a flow that plays its own,
   * e.g. signing a message, which may first open a warning
   */
  hasResolveHaptic?: boolean
  /** Off when a screen draws the footer's card around it, with more than this footer in it */
  hasCard?: boolean
  children?: React.ReactNode
}

const ActionFooter = ({
  onReject,
  onResolve,
  rejectButtonText,
  resolveButtonText,
  resolveButtonShortText,
  resolveDisabled = false,
  resolveType = 'primary',
  rejectButtonTestID = ACTION_FOOTER_TEST_IDS.reject,
  resolveButtonTestID = ACTION_FOOTER_TEST_IDS.resolve,
  withRejectOptions = false,
  rejectOptionsTitle = '',
  rejectOptionText = '',
  resolveNode,
  holdToProceed,
  hasResolveHaptic = true,
  hasCard = true,
  children
}: Props) => {
  const { t } = useTranslation()
  const { theme, styles: buttonStyles } = useTheme(getButtonStyles)
  const { bottom } = useSafeAreaInsets()
  const [doesResolveTextWrap, setDoesResolveTextWrap] = useState(false)

  const handleOnResolve = useCallback(() => onResolve(), [onResolve])

  // The same commit tap as a completed hold, so every request resolves with the same feel
  const handleResolvePress = useCallback(() => {
    if (hasResolveHaptic) playHaptic('commit')
    onResolve()
  }, [hasResolveHaptic, onResolve])

  const handleResolveTextLayout = useCallback(
    (e: NativeSyntheticEvent<TextLayoutEventData>) =>
      setDoesResolveTextWrap(e.nativeEvent.lines.length > 1),
    []
  )

  const holdToProceedButton = holdToProceed ? (
    <View style={flexbox.flex1}>
      <HoldToProceedButton
        testID={resolveButtonTestID}
        size="large"
        text={holdToProceed.text}
        completeText={holdToProceed.completeText}
        buttonType={holdToProceed.buttonType}
        onHoldComplete={handleOnResolve}
        disabled={resolveDisabled}
      />
    </View>
  ) : null

  return (
    <View
      style={hasCard ? getFeeFooterContainerStyle(theme, bottom) : [spacings.ptSm, spacings.phSm]}
    >
      {children}
      <View style={[flexbox.directionRow, { columnGap: SPACING_TY }]}>
        {!!onReject && (
          <View style={flexbox.flex1}>
            <RejectRequestButton
              text={rejectButtonText || t('Reject')}
              hasBottomSpacing={false}
              size="large"
              onReject={onReject}
              withOptions={withRejectOptions}
              optionsTitle={rejectOptionsTitle}
              rejectOptionText={rejectOptionText}
              testID={rejectButtonTestID}
            />
          </View>
        )}
        {resolveNode || holdToProceedButton || (
          <View style={flexbox.flex1}>
            {!!resolveButtonShortText && (
              // An invisible copy of the full text tells whether it fits on one row
              <View pointerEvents="none" style={RESOLVE_TEXT_MEASURE_STYLE}>
                <Text
                  onTextLayout={handleResolveTextLayout}
                  style={[buttonStyles.buttonText, buttonStyles.buttonTextStylesSizeLarge]}
                >
                  {resolveButtonText}
                </Text>
              </View>
            )}
            <Button
              testID={resolveButtonTestID}
              hasBottomSpacing={false}
              size="large"
              type={resolveType}
              onPress={handleResolvePress}
              disabled={resolveDisabled}
              text={
                resolveButtonShortText && doesResolveTextWrap
                  ? resolveButtonShortText
                  : resolveButtonText
              }
            />
          </View>
        )}
      </View>
    </View>
  )
}

export default React.memo(ActionFooter)
