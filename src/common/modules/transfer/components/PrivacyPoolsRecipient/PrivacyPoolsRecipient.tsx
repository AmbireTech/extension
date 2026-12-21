import React from 'react'
import { View } from 'react-native'

import CloseIcon from '@common/assets/svg/CloseIcon'
import IconButton from '@common/components/IconButton'
import PrivacyPoolsAccountAvatar from '@common/components/PrivacyPoolsAccountAvatar'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { ItemPanel } from '@web/components/TransactionsScreen'

type Props = {
  name: string
  /** Where the account was added from, shown like in the recipient options */
  sourceLabel?: string
  /** Goes back to entering an address. */
  onClear: () => void
}

/** Replaces the address field once a Privacy Pools account is picked. Laid out like `Recipient`. */
const PrivacyPoolsRecipient = ({ name, sourceLabel, onClear }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  return (
    <ItemPanel style={{ ...spacings.pbTy, ...spacings.mbTy }}>
      <Text appearance="secondaryText" fontSize={14} weight="medium" style={spacings.mbSm}>
        {t('Add recipient')}
      </Text>
      <View
        testID="privacy-pools-recipient"
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          spacings.phSm,
          spacings.pvTy,
          spacings.mbTy,
          // Like the address field holding a valid address
          {
            // Concentric with the 36 avatar, 8 padding plus the 1px border in (18 + 9)
            borderRadius: getPillRadius(36) + SPACING_TY + 1,
            borderWidth: 1,
            borderColor: theme.successDecorative,
            backgroundColor: theme.primaryBackground
          }
        ]}
      >
        <PrivacyPoolsAccountAvatar size={36} style={spacings.mrSm} />
        <View style={flexbox.flex1}>
          <Text fontSize={14} weight="medium" numberOfLines={1}>
            {name}
          </Text>
          {!!sourceLabel && (
            <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
              {t('From {{seedLabel}}', { seedLabel: sourceLabel })}
            </Text>
          )}
        </View>
        <IconButton
          size="small"
          testID="privacy-pools-recipient-clear"
          onPress={onClear}
          accessibilityLabel={t('Clear')}
          style={spacings.mlTy}
          icon={<CloseIcon width={8} height={8} color={theme.secondaryText} />}
        />
      </View>
    </ItemPanel>
  )
}

export default React.memo(PrivacyPoolsRecipient)
