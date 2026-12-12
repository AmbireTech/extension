import { useMemo, useState } from 'react'

import useRoute from '@common/hooks/useRoute'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

/** The search param that opens the privacy setup on a tab */
const PRIVACY_SETUP_TAB_PARAM = 'tab'

const PRIVACY_MODES: PrivacyMode[] = ['default', 'max', 'custom']

const isPrivacyMode = (value: string | null): value is PrivacyMode =>
  PRIVACY_MODES.some((mode) => mode === value)

/** The route of a privacy setup screen that opens on `tab` */
export const getPrivacySetupTabRoute = (route: string, tab: PrivacyMode) =>
  `${route}?${PRIVACY_SETUP_TAB_PARAM}=${tab}`

/**
 * The tab the privacy setup shows. It opens on the privacy mode, unless the route asks for
 * another one (when coming back from a sub-page), or a settings search result opened one of
 * the opt-outs, which are only on the Custom tab.
 */
const usePrivacySetup = () => {
  const { search, state } = useRoute()
  const privacyMode = usePrivacyMode()

  const tabFromRoute = useMemo(() => {
    const tab = new URLSearchParams(search).get(PRIVACY_SETUP_TAB_PARAM)

    return isPrivacyMode(tab) ? tab : undefined
  }, [search])

  const searchTargetTab: PrivacyMode | undefined = state?.settingsItemId ? 'custom' : undefined

  const [pickedTab, setSelectedTab] = useState<PrivacyMode>()
  // Follows the privacy mode until the user picks a tab, e.g. when the mode loads after the screen
  const selectedTab: PrivacyMode = pickedTab ?? tabFromRoute ?? searchTargetTab ?? privacyMode

  return { selectedTab, setSelectedTab }
}

export default usePrivacySetup
