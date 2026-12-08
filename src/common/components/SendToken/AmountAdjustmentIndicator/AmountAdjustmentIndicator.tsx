import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GestureResponderEvent, LayoutChangeEvent, Pressable, View } from 'react-native'

import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import InfoIcon from '@common/assets/svg/InfoIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Text from '@common/components/Text'
import useShowTooltipAtPress from '@common/components/Tooltip/useShowTooltipAtPress'
import { isMobile } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

import type { AmountAdjustmentInfo } from '@ambire-common/interfaces/transfer'

import styles from './styles'

const TOOLTIP_ID = 'amount-adjustment-tooltip'

type Props = {
  info: AmountAdjustmentInfo
  /** Shows the fee kept in USD rather than in the token itself. */
  tokenUsdPrice?: number
}

/**
 * Says that Max kept part of the balance for the network fee, with how much in a tooltip. Shown
 * under the amount, which is what the fee was taken from.
 */
const AmountAdjustmentIndicator = ({ info, tokenUsdPrice }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const showTooltipAtPress = useShowTooltipAtPress()
  // The tooltip opens next to the indicator on mobile, which needs its size
  const [size, setSize] = useState({ width: 0, height: 0 })

  const formattedFee = useMemo(() => {
    const feeAmount = Number(info.feeAmount)
    if (tokenUsdPrice) return formatDecimals(feeAmount * tokenUsdPrice, 'price')

    return `${formatDecimals(feeAmount, 'precise')} ${info.tokenSymbol}`
  }, [info, tokenUsdPrice])

  const tooltip = useMemo(
    () => ({
      id: TOOLTIP_ID,
      content: t('Max amount adjusted. {{fee}} kept for the network fee.', { fee: formattedFee })
    }),
    [formattedFee, t]
  )

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setSize({ width, height })
  }, [])

  const handlePress = useCallback(
    (event: GestureResponderEvent) => showTooltipAtPress(event, tooltip, size),
    [showTooltipAtPress, tooltip, size]
  )

  // One anchor for the icon and the text together, so the tooltip stays open from one to the
  // other on the web and a tap anywhere on them opens it on mobile
  const indicator = (
    <View
      testID="amount-adjustment-info"
      dataSet={isMobile ? undefined : createGlobalTooltipDataSet(tooltip)}
      // The touch target on mobile, so the tooltip is placed by it rather than by the icon or the
      // text inside (see `useShowTooltipAtPress`)
      pointerEvents={isMobile ? 'box-only' : 'auto'}
      onLayout={isMobile ? handleLayout : undefined}
      style={styles.container}
    >
      <InfoIcon width={12} height={12} color={theme.tertiaryText} />
      <Text
        fontSize={12}
        weight="medium"
        appearance="tertiaryText"
        numberOfLines={1}
        style={[spacings.mlMi, styles.text]}
      >
        {t('Amount adjusted')}
      </Text>
    </View>
  )

  // Mobile has no hover, so the tooltip opens on a tap, like an `InfoIcon` alone does
  if (!isMobile) return indicator

  return (
    <Pressable onPress={handlePress} style={styles.pressable}>
      {indicator}
    </Pressable>
  )
}

export default React.memo(AmountAdjustmentIndicator)
