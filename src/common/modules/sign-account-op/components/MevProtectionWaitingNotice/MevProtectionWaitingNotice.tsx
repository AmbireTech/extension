import React from 'react'
import { View, ViewStyle } from 'react-native'

import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

const SPINNER_STYLE: ViewStyle = { width: 32, height: 32 }

type Props = {
  /** The number of the transaction that will be signed next, starting from 1 */
  next: number
  total: number
}

/**
 * Tells an external signer (hardware wallet, QR wallet) user why a batch sent with MEV
 * protection pauses between two signatures: each transaction waits for the previous one to be
 * confirmed before it can be prepared
 */
const MevProtectionWaitingNotice = ({ next, total }: Props) => {
  const { t } = useTranslation()

  return (
    <View style={[flexbox.alignCenter, flexbox.justifyCenter, spacings.ptLg]}>
      <Spinner style={SPINNER_STYLE} />
      <Text
        fontSize={14}
        appearance="secondaryText"
        style={[text.center, spacings.mtSm]}
        testID="mev-protection-waiting-for-confirmation"
      >
        {t(
          "MEV protection sends each transaction privately, so the next one can only be prepared once the previous one is confirmed. You'll be asked to sign transaction {{next}} of {{total}} on your device right after. This can take a few minutes.",
          { next, total }
        )}
      </Text>
    </View>
  )
}

export default React.memo(MevProtectionWaitingNotice)
