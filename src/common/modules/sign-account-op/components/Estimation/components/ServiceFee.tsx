import React from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'

import { FeePaymentOption } from '@ambire-common/libs/estimate/interfaces'
import InfoIcon from '@common/assets/svg/InfoIcon'
import Select from '@common/components/Select'
import Text from '@common/components/Text'
import Tooltip from '@common/components/Tooltip'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

import getStyles from '../styles'
import { EstimationServiceFee, FeeOption } from '../types'
import PayOption from './PayOption'

const ServiceFee = ({
  feeOption,
  paidByNativeValue,
  serviceFee
}: {
  /** The account and token that pay the fee */
  feeOption?: FeePaymentOption
  paidByNativeValue?: FeeOption | null
  serviceFee?: EstimationServiceFee
}) => {
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getStyles)

  if (!serviceFee || !paidByNativeValue || !feeOption) return null

  return (
    <>
      <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter]}>
        <Text fontSize={12} style={spacings.mvTy}>
          {serviceFee.label?.title ?? t('Additional bridge fee')}
        </Text>
        <InfoIcon width={16} height={16} data-tooltip-id="bridge-fee-icon" style={spacings.mlTy} />
        <Tooltip id="bridge-fee-icon" clickable>
          <View>
            {serviceFee.label ? (
              <Text fontSize={14} appearance="secondaryText" style={spacings.mbMi}>
                {serviceFee.label.tooltip}
              </Text>
            ) : (
              <Text fontSize={14} appearance="secondaryText" style={spacings.mbMi}>
                {t(
                  `The selected bridge provider demands an additional service fee, paid out in ${paidByNativeValue.token?.symbol || 'Unknown token'}. `
                )}
                <Pressable
                  onPress={() => {
                    // eslint-disable-next-line @typescript-eslint/no-floating-promises
                    openInTab({ url: 'https://help.ambire.com/en/articles/13752133-bridge-fees' })
                  }}
                >
                  <Text fontSize={14} weight="medium" appearance="primaryAccent">
                    {t('Learn more')}
                  </Text>
                </Pressable>
              </Text>
            )}
          </View>
        </Tooltip>
      </View>
      <Select
        options={[paidByNativeValue]}
        containerStyle={spacings.mb0}
        value={paidByNativeValue}
        disabled
        defaultValue={paidByNativeValue}
        renderSelectedOption={() => (
          <View style={styles.nativeBridgeFeeContainer}>
            <PayOption
              amount={BigInt(serviceFee.amount)}
              amountUsd={serviceFee.amountUSD}
              feeOption={feeOption}
              paidByAccountLabel={paidByNativeValue.paidByAccountLabel}
            />
          </View>
        )}
        withSearch={false}
      />
    </>
  )
}

export default React.memo(ServiceFee)
