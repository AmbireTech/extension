import { formatUnits } from 'ethers'
import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import { IrCall } from '@ambire-common/libs/humanizer/interfaces'
import Text, { TextType } from '@common/components/Text'
import { ICON_TEXT_GAP } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Props {
  call: IrCall
  textType: TextType
  hasPadding?: boolean
}

const FallbackVisualization: FC<Props> = ({ call, textType, hasPadding = true }) => {
  const { t } = useTranslation()

  return (
    <View
      style={[
        flexbox.flex1,
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.wrap,
        {
          // The same as a humanized call's
          paddingHorizontal: hasPadding ? ICON_TEXT_GAP : 0
        }
      ]}
    >
      {call.to && (
        <>
          <Text
            type={textType}
            appearance="successText"
            weight="semiBold"
            style={{ maxWidth: '100%' }}
          >
            {t(' Interacting with (to): ')}
          </Text>
          <Text type={textType} appearance="secondaryText" style={{ maxWidth: '100%' }} selectable>
            {` ${call.to} `}
          </Text>
        </>
      )}
      <Text type={textType} appearance="successText" weight="semiBold" style={{ maxWidth: '100%' }}>
        {t(' Value to be sent (value): ')}
      </Text>
      <Text selectable type={textType} appearance="secondaryText">
        {` ${formatUnits(call.value || '0x0', 18)} `}
      </Text>
    </View>
  )
}

export default FallbackVisualization
