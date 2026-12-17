import React, { useMemo } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import { IncomingTokenSaleRisk } from '@ambire-common/libs/sellCheck/sellCheck'
import ErrorIcon from '@common/assets/svg/ErrorIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import { FLEXIBLE_PILL_RADIUS } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The token icon's width plus its right margin, so the tag starts under the amount */
const TOKEN_ICON_OFFSET = 24 + SPACING_TY

interface Props {
  saleRisk: IncomingTokenSaleRisk
  style?: StyleProp<ViewStyle>
}

/** What a simulated sale found about an incoming token, shown under its row in "Assets in" */
const SaleRiskTag = ({ saleRisk, style }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  const { Icon, color, backgroundColor, label } = useMemo(() => {
    if (saleRisk.kind === 'cannot-sell')
      return {
        Icon: ErrorIcon,
        color: theme.errorText,
        backgroundColor: theme.errorBackground,
        label: t('Selling failed in a test run')
      }

    return {
      Icon: WarningIcon,
      color: theme.warningText,
      backgroundColor: theme.warningBackground,
      label: t('About {{percent}}% is taken when you sell', { percent: saleRisk.sellFeePercent })
    }
  }, [saleRisk.kind, saleRisk.sellFeePercent, t, theme])

  return (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.alignSelfStart,
        spacings.phTy,
        spacings.pvMi,
        { marginLeft: TOKEN_ICON_OFFSET, backgroundColor, borderRadius: FLEXIBLE_PILL_RADIUS },
        style
      ]}
    >
      <Icon width={12} height={12} color={color} />
      <Text fontSize={12} weight="medium" color={color} style={spacings.mlMi}>
        {label}
      </Text>
    </View>
  )
}

export default React.memo(SaleRiskTag)
