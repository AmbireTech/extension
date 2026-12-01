import Fuse from 'fuse.js'
import { useCallback, useMemo } from 'react'

import { useTranslation } from '@common/config/localization'
import useBiometricsAvailability from '@common/hooks/useBiometricsAvailability'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useToast from '@common/hooks/useToast'
import {
  SETTINGS_ITEMS,
  SettingsItem,
  SettingsItemId
} from '@common/modules/settings/constants/settingsItems'
import {
  CURRENT_SETTINGS_PLATFORM,
  getPlatformText,
  SETTINGS_PAGES
} from '@common/modules/settings/constants/settingsPages'
import useSettingsPages from '@common/modules/settings/hooks/useSettingsPages'
import { openInTab } from '@common/utils/links'
import { SETTINGS_SEARCH_FUSE_OPTIONS } from '@common/utils/search'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

/** A settings page or row that the settings search found */
export type SettingsSearchResult = {
  id: string
  title: string
  /** The page that shows the row, "Settings" for a page or "External link" for a website */
  pageLabel: string
  path: string
  isExternal?: boolean
  /** The row to scroll to and highlight once the page opens, not set for a page */
  settingsItemId?: SettingsItemId
}

const selectHasPasswordSecret = (state: AllControllersMappingType['KeystoreController']) =>
  state.hasPasswordSecret

type SettingsSearchEntry = SettingsSearchResult & {
  description?: string
  keywords?: string[]
}

/**
 * Finds the settings pages and rows of this platform that match the search, empty for an empty
 * search. `openResult` opens a website in a new tab, and a page with the row to scroll to.
 */
const useSettingsSearch = (search: string) => {
  const { t } = useTranslation()
  const { navigate } = useNavigation()
  const { addToast } = useToast()
  const mainPages = useSettingsPages('main')
  const otherPages = useSettingsPages('other')
  const { state: hasPasswordSecret } = useController('KeystoreController', selectHasPasswordSecret)
  const { canEnableBiometrics } = useBiometricsAvailability()

  const fuse = useMemo(() => {
    const visiblePages = [...mainPages, ...otherPages]
    const itemVisibilityState = { hasPasswordSecret, canEnableBiometrics }
    const pageEntries: SettingsSearchEntry[] = visiblePages.map(
      ({ key, label, path, isExternal }) => ({
        id: key,
        title: t(label),
        pageLabel: isExternal ? t('External link') : t('Settings'),
        path,
        isExternal,
        keywords: SETTINGS_PAGES[key].keywords
      })
    )
    const itemEntries = (Object.keys(SETTINGS_ITEMS) as SettingsItemId[]).flatMap(
      (settingsItemId): SettingsSearchEntry[] => {
        const item: SettingsItem = SETTINGS_ITEMS[settingsItemId]
        const page = visiblePages.find(({ key }) => key === item.pageKey)
        if (!page || !item.platforms.includes(CURRENT_SETTINGS_PLATFORM)) return []
        const isVisible = item.isVisible?.[CURRENT_SETTINGS_PLATFORM]
        if (isVisible && !isVisible(itemVisibilityState)) return []

        return [
          {
            id: settingsItemId,
            title: t(item.title),
            pageLabel: t(page.label),
            path: item.searchPath?.[CURRENT_SETTINGS_PLATFORM] ?? page.path,
            description: item.description ? t(getPlatformText(item.description)) : undefined,
            keywords: item.keywords,
            settingsItemId
          }
        ]
      }
    )

    return new Fuse([...pageEntries, ...itemEntries], SETTINGS_SEARCH_FUSE_OPTIONS)
  }, [mainPages, otherPages, hasPasswordSecret, canEnableBiometrics, t])

  const results: SettingsSearchResult[] = useMemo(() => {
    const query = search.trim()
    if (!query) return []

    return fuse
      .search(query)
      .map(({ item: { id, title, pageLabel, path, isExternal, settingsItemId } }) => ({
        id,
        title,
        pageLabel,
        path,
        isExternal,
        settingsItemId
      }))
  }, [fuse, search])

  const openResult = useCallback(
    async ({ path, isExternal, settingsItemId }: SettingsSearchResult) => {
      if (!isExternal) {
        navigate(path, { state: { settingsItemId } })
        return
      }

      try {
        await openInTab({ url: path })
      } catch {
        addToast(t('Failed to open link'), { type: 'error' })
      }
    },
    [navigate, addToast, t]
  )

  return { results, openResult }
}

export default useSettingsSearch
