import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'

import DiscordLogo from '@common/assets/svg/DiscordLogo'
import TelegramLogo from '@common/assets/svg/TelegramLogo'
import TwitterLogo from '@common/assets/svg/TwitterLogo'
import ListSection from '@common/components/ListSection'
import { DISCORD_URL, TELEGRAM_URL, TWITTER_URL } from '@common/constants/social'
import SettingsMenuRow from '@common/modules/settings/components/SettingsMenuRow'
import SettingsSearch from '@common/modules/settings/components/SettingsSearch'
import useSettingsPages from '@common/modules/settings/hooks/useSettingsPages'
import { SPACING_LG } from '@common/styles/spacings'

export const SOCIAL = [
  { Icon: TwitterLogo, url: TWITTER_URL, label: 'X' },
  { Icon: TelegramLogo, url: TELEGRAM_URL, label: 'Telegram' },
  { Icon: DiscordLogo, url: DISCORD_URL, label: 'Discord' }
]

/** The settings pages of the main group that go under "Security and privacy", the rest under "Wallet" */
const SECURITY_PAGE_KEYS = [
  'recovery-phrases',
  'device-password-change',
  'device-password-set',
  'device-password-recovery',
  'opt-outs'
]
const SECTIONS_STYLE: ViewStyle = { rowGap: SPACING_LG }

/**
 * The menu of the mobile app, and of the extension's popup and side panel, which copy it: the
 * settings pages of this platform in sections, under a search
 */
const SettingsMenu = () => {
  const { t } = useTranslation()
  const settingsLinks = useSettingsPages('main')
  const otherLinks = useSettingsPages('other')

  const [walletLinks, securityLinks] = useMemo(
    () => [
      settingsLinks.filter(({ key }) => !SECURITY_PAGE_KEYS.includes(key)),
      settingsLinks.filter(({ key }) => SECURITY_PAGE_KEYS.includes(key))
    ],
    [settingsLinks]
  )

  return (
    <SettingsSearch>
      <View style={SECTIONS_STYLE}>
        <ListSection title={t('Wallet')}>
          {walletLinks.map(({ key, ...link }) => (
            <SettingsMenuRow key={key} {...link} />
          ))}
        </ListSection>
        {!!securityLinks.length && (
          <ListSection title={t('Security and privacy')}>
            {securityLinks.map(({ key, ...link }) => (
              <SettingsMenuRow key={key} {...link} />
            ))}
          </ListSection>
        )}
        <ListSection title={t('Help')}>
          {otherLinks.map(({ key, ...link }) => (
            <SettingsMenuRow key={key} {...link} />
          ))}
        </ListSection>
        <ListSection title={t('Follow Ambire')}>
          {SOCIAL.map(({ Icon, url, label }) => (
            <SettingsMenuRow key={url} label={label} path={url} Icon={Icon} isExternal />
          ))}
        </ListSection>
      </View>
    </SettingsSearch>
  )
}

export default React.memo(SettingsMenu)
