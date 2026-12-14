import React, { useCallback } from 'react'
import { View } from 'react-native'

import PrivacyIcon from '@common/assets/svg/PrivacyIcon'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useDappCatalogSetting from '@common/modules/explore/hooks/useDappCatalogSetting'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

/** Shown in place of the app catalog in Explore while the user has opted out of it */
const DappCatalogOffCard = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { enableDappCatalog } = useDappCatalogSetting()

  const handleTurnOn = useCallback(() => {
    playHaptic('commit')
    enableDappCatalog()
  }, [enableDappCatalog])

  return (
    <View
      style={[
        spacings.pv,
        spacings.ph,
        spacings.mbSm,
        flexbox.alignCenter,
        { backgroundColor: theme.secondaryBackground, borderRadius: BORDER_RADIUS_PRIMARY }
      ]}
      testID="dapp-catalog-off-card"
    >
      <View style={spacings.mbSm}>
        <PrivacyIcon width={28} height={28} color={theme.primary} />
      </View>
      <Text fontSize={16} weight="semiBold" style={[text.center, spacings.mbTy]}>
        {t('App catalog is off')}
      </Text>
      <Text fontSize={14} appearance="secondaryText" style={[text.center, spacings.mb]}>
        {t(
          "To protect your privacy, Ambire doesn't download the list of popular apps. Turning it on downloads the list from DefiLlama and loads the app logos from other websites, which can see your IP address."
        )}
      </Text>
      <Button
        text={t('Turn on')}
        type="primary"
        onPress={handleTurnOn}
        size="small"
        hasBottomSpacing={false}
        testID="dapp-catalog-turn-on-btn"
      />
    </View>
  )
}

export default React.memo(DappCatalogOffCard)
