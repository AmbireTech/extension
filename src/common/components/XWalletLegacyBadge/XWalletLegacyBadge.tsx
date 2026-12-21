import React from 'react'
import { View } from 'react-native'

import Badge from '@common/components/Badge'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useXWalletMigration from '@common/modules/wallet-staking/hooks/useXWalletMigration'
import spacings from '@common/styles/spacings'

const DOT_SIZE = 6

interface Props {
  address: string
  chainId: bigint
  xWalletAmount: bigint
  testID?: string
}

/**
 * Marks an xWALLET balance the user can still migrate to stkWALLET. It's only a label - the
 * migration starts from `XWalletMigrationBanner` in the token details. Renders nothing for any
 * other token, so it can sit next to a token's symbol without the surrounding screen having to
 * know what the token is.
 */
const XWalletLegacyBadge = ({ address, chainId, xWalletAmount, testID }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { isLegacyXWallet } = useXWalletMigration({ address, chainId, xWalletAmount })
  const tooltipContent = t(
    '$xWALLET was the original staking token for the underlying $WALLET token. It was replaced by $stkWALLET.'
  )

  if (!isLegacyXWallet) return null

  return (
    <Badge
      type="warning"
      text={t('Legacy')}
      tooltipText={tooltipContent}
      isTooltipOnBadge
      isIconLeading
      style={spacings.mlTy}
      testId={testID}
    >
      <View
        style={{
          width: DOT_SIZE,
          height: DOT_SIZE,
          borderRadius: DOT_SIZE / 2,
          backgroundColor: theme.errorText
        }}
      />
    </Badge>
  )
}

export default React.memo(XWalletLegacyBadge)
