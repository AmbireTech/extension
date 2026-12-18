import React, { useMemo } from 'react'
import { View } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import Badge from '@common/components/Badge'
import ItemPanel from '@common/components/ItemPanel'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import PrivacyInfoCard, {
  PrivacyInfoItem
} from '@common/modules/privacy-setup/components/PrivacyInfoCard'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

/** Explains the default privacy: every feature works, and who gets some of the data for it */
const DefaultPrivacyTab = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const privacyMode = usePrivacyMode()

  const dataRecipients = useMemo<PrivacyInfoItem[]>(
    () => [
      {
        id: 'ambire-rpc',
        icon: 'network',
        title: t('Ambire RPC proxy'),
        description: t('On every network: your IP address, accounts, balances and transactions')
      },
      {
        id: 'ambire-services',
        icon: 'user',
        title: t('Ambire services'),
        description: t('Account addresses and the tokens you hold')
      },
      {
        id: 'swap-partners',
        icon: 'swap',
        title: t('Swap partners'),
        description: t('Only when you ask for a price in Swap')
      },
      {
        id: 'fee-services',
        icon: 'fuel',
        title: t('Fee services'),
        description: t('Only when you pay a fee with tokens')
      },
      {
        id: 'usage-data',
        icon: 'chart',
        title: t('Usage data and crash reports'),
        description: t('Anonymous, without addresses or keys')
      }
    ],
    [t]
  )

  return (
    <View>
      <ItemPanel style={spacings.mbLg}>
        <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifySpaceBetween]}>
          <Text fontSize={14} weight="medium" style={flexbox.flex1}>
            {t('Every feature works')}
          </Text>
          {privacyMode === 'default' && (
            <Badge text={t('On')} type="success" isIconLeading>
              <CheckCircleFilledIcon width={14} height={14} color={theme.successDecorative} />
            </Badge>
          )}
        </View>
        <Text fontSize={12} appearance="secondaryText" style={spacings.mtMi}>
          {t(
            "All features are on, today's and new ones, for the best experience. In return, several services get some of your data."
          )}
        </Text>
      </ItemPanel>
      <PrivacyInfoCard title={t('Who gets some of your data')} items={dataRecipients} />
      <Text fontSize={12} appearance="secondaryText" style={spacings.mtSm}>
        {t('To stop only some of these, pick Custom.')}
      </Text>
    </View>
  )
}

export default React.memo(DefaultPrivacyTab)
