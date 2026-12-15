import { useEffect } from 'react'

import useController from '@common/hooks/useController'

/**
 * Lets the background start the downloads of Explore (the app catalog and the trending tokens),
 * which it doesn't do before the first render of the dashboard: that comes after onboarding, where
 * the user may opt out of them. Asking again does nothing. Mobile asks through
 * `INIT_DEFERRED_CONTROLLERS` instead.
 */
const useStartExploreDownloads = () => {
  const { dispatch } = useController('DappsController')

  useEffect(() => {
    dispatch({ type: 'method', params: { method: 'startExploreDownloads', args: [] } })
  }, [dispatch])
}

export default useStartExploreDownloads
