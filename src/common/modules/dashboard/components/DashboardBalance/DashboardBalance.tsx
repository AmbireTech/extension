import React from 'react'
import { ColorValue, Pressable, TextStyle, View, ViewStyle } from 'react-native'

import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import LoadingPulse from '@common/components/LoadingPulse'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { privateValue } from '@common/utils/ui'

// Roboto's metrics, in units of its 2048 em: the text box is its ascent (1900) plus descent
// (500), and digits are as tall as its capitals (1456)
const ROBOTO_TEXT_BOX_RATIO = 2400 / 2048
/** How far above the middle of its text box the middle of a Roboto digit sits */
const ROBOTO_DIGIT_OFFSET_RATIO = (2400 / 2 - (1900 - 1456 / 2)) / 2048
const DOLLARS_FONT_SIZE = 38
const CENTS_FONT_SIZE = 20

// Shared so both the balance amount and its skeleton have the same height;
// otherwise showing/hiding the refresh button next to it causes a layout shift.
export const BALANCE_HEIGHT = Math.round(DOLLARS_FONT_SIZE * ROBOTO_TEXT_BOX_RATIO)
export const BALANCE_SKELETON_WIDTH = 180
export const THRESHOLD_AMOUNT_TO_HIDE_BALANCE_DECIMALS = 10000

// The cents sit on the dollars' baseline, inside the dollars' box. Each text is as tall as its
// font's own box, so no platform adds space above or below it, and the amount is moved down by
// the little that Roboto's digits sit high in that box, which centres them in the balance's height
const AMOUNT_STYLE: ViewStyle = {
  ...flexbox.directionRow,
  alignItems: 'baseline',
  transform: [{ translateY: DOLLARS_FONT_SIZE * ROBOTO_DIGIT_OFFSET_RATIO }]
}
const DOLLARS_STYLE: TextStyle = { lineHeight: BALANCE_HEIGHT }
const CENTS_STYLE: TextStyle = { lineHeight: Math.round(CENTS_FONT_SIZE * ROBOTO_TEXT_BOX_RATIO) }

type Variant = 'skeleton' | 'ready' | 'cached'

interface Props {
  totalAmount: number
  color: ColorValue
  isPrivacyModeEnabled: boolean
  // 'skeleton' shows the loading block, 'ready' the live value, 'cached' the last
  // known value with an opacity pulse (while the fresh portfolio loads).
  variant: Variant
  // Rendered before the amount (e.g. the verification badge in the overview).
  badge?: React.ReactNode
  onPress?: () => void
  testID?: string
}

// Pure presentational balance: the total portfolio amount, its skeleton, and the
// cached-loading pulse. Reused by DashboardOverview (live) and DashboardShell (cached).
const DashboardBalance: React.FC<Props> = ({
  totalAmount,
  color,
  isPrivacyModeEnabled,
  variant,
  badge,
  onPress,
  testID
}) => {
  const { t } = useTranslation()

  if (variant === 'skeleton') {
    return (
      <SkeletonLoader
        lowOpacity
        width={BALANCE_SKELETON_WIDTH}
        height={BALANCE_HEIGHT}
        borderRadius={getPillRadius(BALANCE_HEIGHT)}
      />
    )
  }

  // Shown even when the user opted out of our price API, as the tokens are then priced from the
  // network: the total may leave out the tokens it couldn't price, but it's never hidden
  const formattedAmount = formatDecimals(totalAmount, 'value')
  const [integerPart, decimalPart] = formattedAmount.split('.')

  const amount = (
    <Pressable testID={testID} onPress={onPress} style={AMOUNT_STYLE}>
      <Text
        fontSize={DOLLARS_FONT_SIZE}
        shouldScale={false}
        weight="number_bold"
        style={DOLLARS_STYLE}
        color={color}
        testID="total-portfolio-amount-integer"
      >
        {privateValue(integerPart, isPrivacyModeEnabled, 7)}
      </Text>
      {totalAmount < THRESHOLD_AMOUNT_TO_HIDE_BALANCE_DECIMALS &&
        !isPrivacyModeEnabled &&
        typeof decimalPart === 'string' && (
          <Text
            fontSize={CENTS_FONT_SIZE}
            shouldScale={false}
            weight="number_bold"
            color={color}
            style={CENTS_STYLE}
          >
            {t('.')}
            {decimalPart}
          </Text>
        )}
    </Pressable>
  )

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter]}>
      {badge}
      {variant === 'cached' ? <LoadingPulse>{amount}</LoadingPulse> : amount}
    </View>
  )
}

export default React.memo(DashboardBalance)
