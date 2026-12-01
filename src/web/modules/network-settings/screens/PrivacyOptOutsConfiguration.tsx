import React from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import Button from '@common/components/Button'
import { PanelBackButton } from '@common/components/Panel/Panel'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { ROUTES } from '@common/modules/router/constants/common'
import PrivacyOptOutsList from '@common/modules/settings/components/PrivacyOptOuts/PrivacyOptOutsList'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { TabLayoutContainer } from '@web/components/TabLayoutWrapper'
import SettingsPageHeader from '@web/modules/settings/components/SettingsPageHeader'

import getStyles from './styles'

const PrivacyOptOutsConfiguration = () => {
  const { styles, theme } = useTheme(getStyles)
  const { t } = useTranslation()
  const { navigate } = useNavigation()

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      {/* The whole page scrolls, like the opt-outs in the settings. A fixed height box
      that scrolls on its own hides the options below it, as its scrollbar is not always shown */}
      <ScrollableWrapper style={flexbox.flex1}>
        <View
          style={[
            styles.privacyOptOutsContentContainer,
            flexbox.alignSelfCenter,
            spacings.mt3Xl,
            spacings.pbSLg,
            { maxWidth: 568 }
          ]}
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbSm]}>
            <PanelBackButton onPress={() => navigate(ROUTES.getStarted)} style={spacings.mrTy} />
            <SettingsPageHeader title={t('Privacy Opt-outs configuration')} style={spacings.mb0} />
          </View>
          <PrivacyOptOutsList />
          <View style={[flexbox.directionRow, flexbox.alignSelfEnd]}>
            <Button
              type="primary"
              style={{ minWidth: 220 }}
              hasBottomSpacing={false}
              onPress={() => navigate(ROUTES.getStarted)}
              text={t('Confirm and go back')}
            />
          </View>
        </View>
      </ScrollableWrapper>
    </TabLayoutContainer>
  )
}

export default React.memo(PrivacyOptOutsConfiguration)
