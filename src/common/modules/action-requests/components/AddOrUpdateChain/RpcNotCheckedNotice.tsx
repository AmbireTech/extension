import React from 'react'
import { View } from 'react-native'

import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { SPACING_TY } from '@common/styles/spacings'

/**
 * Shown in place of what an app's RPC supports until the user asks to check it. Checking it
 * contacts the app's server, so it's done only once the user agrees to it.
 */
const RpcNotCheckedNotice = ({
  responsiveSizeMultiplier = 1
}: {
  responsiveSizeMultiplier?: number
}) => {
  const { t } = useTranslation()

  return (
    <View>
      <Text
        fontSize={16 * responsiveSizeMultiplier}
        weight="medium"
        style={{ marginBottom: SPACING_TY * responsiveSizeMultiplier }}
      >
        {t('Not checked')}
      </Text>
      <Text fontSize={14 * responsiveSizeMultiplier} appearance="secondaryText">
        {t(
          "Check this RPC before you continue, to make sure it works and is for the right network. Checking it connects to the app's server, which can see your IP address."
        )}
      </Text>
    </View>
  )
}

export default React.memo(RpcNotCheckedNotice)
