import { formatUnits } from 'ethers'
import React from 'react'
import { View } from 'react-native'

import { IrCall } from '@ambire-common/libs/humanizer/interfaces'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme/useTheme'
import { SPACING_SM, SPACING_TY } from '@common/styles/spacings'

import getStyles from './styles'

interface Props {
  call: IrCall
  styles: Record<string, any>
}

const ExpandedContent = ({ call }: Props) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)

  return (
    <View
      style={
        // On mobile the expanded card is already padded, so this only wastes width
        isMobile
          ? undefined
          : {
              paddingHorizontal: SPACING_SM,
              paddingVertical: SPACING_TY
            }
      }
    >
      {call.to && (
        <Text type="caption" selectable style={styles.bodyText}>
          <Text type="caption" style={styles.bodyText}>
            {t('Interacting with (to): ')}
          </Text>
          {call.to}
        </Text>
      )}
      <Text type="caption" selectable style={styles.bodyText}>
        <Text type="caption" style={styles.bodyText}>
          {t('Value to be sent (value): ')}
        </Text>
        {formatUnits(call.value || '0x0', 18)}
      </Text>

      <Text type="caption" selectable style={styles.bodyText}>
        <Text type="caption" style={styles.bodyText}>
          {t('Data: ')}
        </Text>
        <Text type="caption" style={styles.bodyText}>
          {call.data}
        </Text>
      </Text>
    </View>
  )
}

export default ExpandedContent
