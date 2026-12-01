import { useCallback, useEffect, useMemo, useState } from 'react'

import { CRASH_ANALYTICS_ENABLED_DEFAULT } from '@common/config/analytics/CrashAnalytics'
import useController from '@common/hooks/useController'
import useRoute from '@common/hooks/useRoute'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

/** The search param that opens the privacy setup on a tab */
export const PRIVACY_SETUP_TAB_PARAM = 'tab'

const PRIVACY_MODES: PrivacyMode[] = ['default', 'max', 'custom']

const isPrivacyMode = (value: string | null): value is PrivacyMode =>
  PRIVACY_MODES.some((mode) => mode === value)

const selectSetMaxPrivacyStatus = (state: AllControllersMappingType['MainController']) =>
  state.statuses.setMaxPrivacy

/**
 * The tab the privacy setup shows, and turning max privacy on or off. The tab opens on the
 * privacy mode, unless the route asks for another one (when coming back from a sub-page).
 */
const usePrivacySetup = () => {
  const { search } = useRoute()
  const privacyMode = usePrivacyMode()
  const { state: setMaxPrivacyStatus, dispatch: mainDispatch } = useController(
    'MainController',
    selectSetMaxPrivacyStatus
  )

  const tabFromRoute = useMemo(() => {
    const tab = new URLSearchParams(search).get(PRIVACY_SETUP_TAB_PARAM)

    return isPrivacyMode(tab) ? tab : undefined
  }, [search])

  const [pickedTab, setSelectedTab] = useState<PrivacyMode | undefined>(tabFromRoute)
  // Follows the privacy mode until the user picks a tab, e.g. when the mode loads after the screen
  const selectedTab: PrivacyMode = pickedTab ?? privacyMode

  useEffect(() => {
    if (tabFromRoute) setSelectedTab(tabFromRoute)
  }, [tabFromRoute])

  const { dispatch: walletStateDispatch } = useController('WalletStateController')

  /** Turning it off turns on the default privacy */
  const setMaxPrivacy = useCallback(
    (isEnabled: boolean) => {
      mainDispatch({ type: 'method', params: { method: 'setMaxPrivacy', args: [isEnabled] } })
      // The crash reports are the app's own setting, so the app sets them along
      walletStateDispatch({
        type: 'method',
        params: {
          method: 'setCrashAnalytics',
          args: [isEnabled ? false : CRASH_ANALYTICS_ENABLED_DEFAULT]
        }
      })
    },
    [mainDispatch, walletStateDispatch]
  )

  return {
    privacyMode,
    selectedTab,
    setSelectedTab,
    setMaxPrivacy,
    isSettingMaxPrivacy: !!setMaxPrivacyStatus && setMaxPrivacyStatus !== 'INITIAL'
  }
}

export default usePrivacySetup
