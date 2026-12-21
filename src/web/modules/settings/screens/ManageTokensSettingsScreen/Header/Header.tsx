import React from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import Text from '@common/components/Text'
import spacings from '@common/styles/spacings'

const Header = () => {
  const { t } = useTranslation()

  return (
    <View style={[{ maxWidth: 512 }, spacings.mbLg]}>
      <Text type="title" appearance="primaryText" style={spacings.mbMi}>
        {t('Custom and hidden assets')}
      </Text>
      <Text appearance="secondaryText">
        {t(
          'Manage your custom and hidden assets. These settings will be applied across all accounts.'
        )}
      </Text>
    </View>
  )
}

export default React.memo(Header)
