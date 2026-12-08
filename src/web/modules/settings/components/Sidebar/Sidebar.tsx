import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View, ViewStyle } from 'react-native'

import AmbireLogoSquare from '@common/assets/svg/AmbireLogoSquare'
import DashboardIcon from '@common/assets/svg/DashboardIcon'
import GlassView from '@common/components/GlassView'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Text from '@common/components/Text'
import useNavigation from '@common/hooks/useNavigation'
import useRoute from '@common/hooks/useRoute'
import useTheme from '@common/hooks/useTheme'
import { ROUTES, WEB_ROUTES } from '@common/modules/router/constants/common'
import SettingsLink from '@common/modules/settings/components/SettingsLink'
import SettingsSearch from '@common/modules/settings/components/SettingsSearch'
import useSettingsPages from '@common/modules/settings/hooks/useSettingsPages'
import { BUTTON_HEIGHT } from '@common/components/Button'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

// Fills the rest of the sidebar, so the links below the search still scroll
const SETTINGS_SEARCH_STYLE: ViewStyle = { ...flexbox.flex1, minHeight: 0 }

const Sidebar = ({ activeLink }: { activeLink?: string }) => {
  const { theme, styles } = useTheme(getStyles)
  const settingsLinks = useSettingsPages('main')
  const otherLinks = useSettingsPages('other')
  const { state } = useRoute()
  const { navigate } = useNavigation()
  const [validBackRoute, setValidBackRoute] = useState<'dashboard' | 'transfer' | null>(null)
  const isTransferPreviousPage = state?.prevRoute?.pathname?.includes(ROUTES.transfer)
  const isDashboardPreviousPage = state?.prevRoute?.pathname.includes(WEB_ROUTES.dashboard)
  const { t } = useTranslation()

  useEffect(() => {
    // No need to reset it as navigating out of settings will unmount the component
    if (validBackRoute) return

    if (isTransferPreviousPage) {
      setValidBackRoute('transfer')
    } else if (isDashboardPreviousPage) {
      setValidBackRoute('dashboard')
    }
  }, [isDashboardPreviousPage, isTransferPreviousPage, validBackRoute])

  const glassViewStyle: ViewStyle & React.CSSProperties = {
    flexDirection: 'column',
    paddingLeft: SPACING_TY,
    paddingBottom: SPACING_TY,
    paddingRight: SPACING_TY,
    height: '100%',
    display: 'flex'
  }

  return (
    <View
      style={{
        ...spacings.pbLg,
        ...spacings.mlTy,
        ...spacings.mvTy,
        height: '100%',
        position: 'relative'
      }}
    >
      <GlassView cssStyle={glassViewStyle} style={glassViewStyle}>
        <View style={styles.settingsTitleWrapper}>
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            <AmbireLogoSquare width={28} height={28} color={theme.neutral900} />
            <Text fontSize={20} style={spacings.mlMi} weight="semiBold">
              {t('Settings')}
            </Text>
          </View>
          {!!validBackRoute && (
            <Pressable
              style={{ width: BUTTON_HEIGHT, height: BUTTON_HEIGHT, ...flexbox.center }}
              onPress={() => {
                navigate(WEB_ROUTES.dashboard)
              }}
            >
              {({ hovered }: any) => (
                <DashboardIcon color={hovered ? theme.primaryText : theme.iconPrimary} />
              )}
            </Pressable>
          )}
        </View>
        <SettingsSearch style={SETTINGS_SEARCH_STYLE}>
          <ScrollableWrapper>
            {settingsLinks.map((link, i) => {
              const isActive = activeLink === link.key

              return (
                <SettingsLink
                  isSidebarLink
                  {...link}
                  key={link.key}
                  testID={`settings-nav-${link.key}`}
                  isActive={isActive}
                  style={i === settingsLinks.length - 1 ? spacings.mb0 : {}}
                />
              )
            })}
            <View style={spacings.mbXl} />
            {otherLinks.map((link, i) => {
              const isActive = activeLink === link.key

              return (
                <SettingsLink
                  isSidebarLink
                  {...link}
                  key={link.key}
                  testID={`settings-nav-${link.key}`}
                  isActive={isActive}
                  style={i === otherLinks.length - 1 ? spacings.mb0 : {}}
                />
              )
            })}
          </ScrollableWrapper>
        </SettingsSearch>
      </GlassView>
    </View>
  )
}

export default React.memo(Sidebar)
