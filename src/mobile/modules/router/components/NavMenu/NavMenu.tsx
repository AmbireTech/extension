import React from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import DiscordIcon from '@common/assets/svg/DiscordIcon'
import TelegramIcon from '@common/assets/svg/TelegramIcon'
import TwitterIcon from '@common/assets/svg/TwitterIcon'
import { DISCORD_URL, TELEGRAM_URL, TWITTER_URL } from '@common/constants/social'
import useTheme from '@common/hooks/useTheme'
import SettingsLink from '@common/modules/settings/components/SettingsLink'
import SettingsSearch from '@common/modules/settings/components/SettingsSearch'
import useSettingsPages from '@common/modules/settings/hooks/useSettingsPages'
import spacings from '@common/styles/spacings'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

import getStyles from './styles'

export const SOCIAL = [
  { Icon: TwitterIcon, url: TWITTER_URL, label: 'X' },
  { Icon: TelegramIcon, url: TELEGRAM_URL, label: 'Telegram' },
  { Icon: DiscordIcon, url: DISCORD_URL, label: 'Discord' }
]

const NavMenu = () => {
  const { t } = useTranslation()
  const { theme } = useTheme(getStyles)
  const settingsLinks = useSettingsPages('main')
  const otherLinks = useSettingsPages('other')

  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent withScroll title={t('Menu')} withBackButton>
        <SettingsSearch>
          <View
            style={[
              spacings.pbSm,
              {
                borderBottomWidth: 1,
                borderBottomColor: theme.primaryBorder
              }
            ]}
          >
            {settingsLinks.map(({ Icon, ...link }) => (
              <SettingsLink {...link} Icon={Icon} key={link.key} isActive={false} />
            ))}
          </View>
          <View
            style={[
              spacings.pvSm,
              {
                borderBottomWidth: 1,
                borderBottomColor: theme.primaryBorder
              }
            ]}
          >
            {otherLinks.map(({ Icon, ...link }) => (
              <SettingsLink {...link} Icon={Icon} key={link.key} isActive={false} />
            ))}
          </View>
          <View style={[spacings.ptSm]}>
            {SOCIAL.map(({ Icon, ...link }) => (
              <SettingsLink
                {...link}
                Icon={Icon}
                key={link.url}
                path={link.url}
                isActive={false}
                isExternal
              />
            ))}
          </View>
        </SettingsSearch>
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(NavMenu)
