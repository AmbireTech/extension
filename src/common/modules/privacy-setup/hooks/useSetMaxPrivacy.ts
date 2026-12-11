import { useCallback } from 'react'

import { CRASH_ANALYTICS_ENABLED_DEFAULT } from '@common/config/analytics/CrashAnalytics'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectSetMaxPrivacyStatus = (state: AllControllersMappingType['MainController']) =>
  state.statuses.setMaxPrivacy

/** Turns max privacy on, or off, which turns on the default privacy */
const useSetMaxPrivacy = () => {
  const { state: setMaxPrivacyStatus, dispatch: mainDispatch } = useController(
    'MainController',
    selectSetMaxPrivacyStatus
  )
  const { dispatch: walletStateDispatch } = useController('WalletStateController')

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
    setMaxPrivacy,
    isSettingMaxPrivacy: !!setMaxPrivacyStatus && setMaxPrivacyStatus !== 'INITIAL'
  }
}

export default useSetMaxPrivacy
