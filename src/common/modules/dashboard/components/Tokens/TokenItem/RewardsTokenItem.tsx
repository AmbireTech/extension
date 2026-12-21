import React, { useMemo } from 'react'

import Button, { Props } from '@common/components/Button'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'

import BaseTokenItem from './BaseTokenItem'

import type { TokenResult } from '@ambire-common/libs/portfolio'
export interface ClaimButtonProps extends Omit<Props, 'type'> {}

const ClaimButton = ({ textStyle, ...rest }: ClaimButtonProps) => {
  const { theme } = useTheme()

  const claimStyles = useMemo(
    () => ({
      container: {
        backgroundColor: theme.accentTint,
        borderColor: theme.accentBorder,
        borderWidth: 1
      },
      text: {
        color: theme.primaryAccent
      }
    }),
    [theme]
  )

  return (
    <Button
      {...rest}
      type="secondary"
      style={[claimStyles.container]}
      textStyle={[claimStyles.text, textStyle]}
    />
  )
}

const RewardsTokenItem = ({
  token,
  onPress,
  actionButtonText
}: {
  token: TokenResult
  onPress?: () => void
  actionButtonText?: string
}) => {
  const { t } = useTranslation()

  return (
    <BaseTokenItem
      rewardsStyle
      token={token}
      onPress={onPress}
      decimalRulesType="noDecimal"
      hasBottomSpacing
      extraActions={
        onPress &&
        actionButtonText && (
          <ClaimButton
            size="small"
            hasBottomSpacing={false}
            onPress={onPress}
            text={t('{{actionButtonText}}', { actionButtonText })}
          />
        )
      }
      borderRadius={BORDER_RADIUS_CARD}
      wrapperTestID="projected-rewards-asset-button"
    />
  )
}

export default React.memo(RewardsTokenItem)
