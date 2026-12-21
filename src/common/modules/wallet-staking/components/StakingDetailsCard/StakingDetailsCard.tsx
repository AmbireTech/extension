import React from 'react'
import { View } from 'react-native'

import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import DetailRow from '@common/modules/wallet-staking/components/DetailRow'
import StakingApy from '@common/modules/wallet-staking/components/StakingApy'

import getStyles from './styles'

import type { WalletStakingFormState } from '@common/modules/wallet-staking/hooks/useWalletStakingForm'

interface Props {
  form: WalletStakingFormState
}

/** The Swap & Bridge fee tier preview, the APY and - while unstaking - the unbond period. */
const StakingDetailsCard = ({ form }: Props) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const {
    mode,
    currentFeePercent,
    projectedFeePercent,
    shouldShowFeePreview,
    onOpenFeeInfoBottomSheet
  } = form

  return (
    <View style={styles.detailsCard}>
      {shouldShowFeePreview && (
        <View style={styles.feePreviewRow}>
          <View style={styles.feePreviewLabel}>
            <Text type="caption" appearance="secondaryText">
              {t('Swap & Bridge fee tier')}
            </Text>
            <Button
              text={t('Tier details')}
              type="outline"
              size="tiny"
              onPress={onOpenFeeInfoBottomSheet}
              hasBottomSpacing={false}
              submitOnEnter={false}
              style={styles.feeDetailsButton}
              testID="wallet-staking-fee-details-button"
              childrenPosition="right"
            >
              <ChevronRightIcon color={theme.primaryAccent} />
            </Button>
          </View>
          <View style={styles.feePreviewValues}>
            {projectedFeePercent !== currentFeePercent && (
              <Text type="caption" appearance="errorText" style={styles.feePreviewOldFee}>
                {currentFeePercent.toFixed(2)}%
              </Text>
            )}
            <Text type="title" color={theme.primaryAccent}>
              {projectedFeePercent.toFixed(2)}%
            </Text>
          </View>
        </View>
      )}

      <View style={styles.cardDetails}>
        <StakingApy />
        {mode === 'unstake' && (
          <DetailRow label={t('Lock')}>
            <Text appearance="secondaryText">{t('30 days unbond period')}</Text>
          </DetailRow>
        )}
      </View>
    </View>
  )
}

export default React.memo(StakingDetailsCard)
