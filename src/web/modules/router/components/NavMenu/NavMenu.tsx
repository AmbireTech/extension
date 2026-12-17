import React, { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import MaximizeIcon from '@common/assets/svg/MaximizeIcon'
import BackButton from '@common/components/BackButton'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import HeaderButton from '@common/components/HeaderButton'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { HeaderWithTitle } from '@common/modules/header/components/Header/Header'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import SettingsMenu from '@common/modules/settings/components/SettingsMenu'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import { getUiType } from '@common/utils/uiType'
import {
  TabLayoutContainer,
  tabLayoutWidths,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import commonWebStyles from '@web/styles/utils/common'

export { SOCIAL } from '@common/modules/settings/components/SettingsMenu'

const { isTab } = getUiType()
const expandViewTooltipId = 'expand-view-tooltip'

const NavMenu = () => {
  const { t } = useTranslation()
  const { navigate } = useNavigation()
  const { theme } = useTheme()

  useEffect(() => {
    if (isTab) {
      navigate('accounts')
    }
  }, [navigate])

  return (
    <TabLayoutContainer
      hideFooterInPopup
      width="full"
      footer={<BackButton />}
      footerStyle={{ maxWidth: tabLayoutWidths.xl }}
      header={
        <HeaderWithTitle title={t('Menu')}>
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            <HeaderButton
              icon={
                <MaximizeIcon
                  color={theme.primaryText}
                  dataSet={createGlobalTooltipDataSet({
                    id: expandViewTooltipId,
                    content: t('Expand view')
                  })}
                  width={24}
                  height={24}
                />
              }
              accessibilityLabel={t('Expand view')}
              onPress={() =>
                openInTab({
                  url: `tab.html#/${WEB_ROUTES.dashboard}`,
                  shouldCloseCurrentWindow: true
                })
              }
            />
          </View>
        </HeaderWithTitle>
      }
      style={spacings.ph0}
      withHorizontalPadding={false}
    >
      <TabLayoutWrapperMainContent contentContainerStyle={spacings.pbLg}>
        {/* The menu of the mobile app, as the popup and the side panel copy its layout */}
        <View style={[commonWebStyles.contentContainer, spacings.phSm]}>
          <SettingsMenu />
        </View>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(NavMenu)
