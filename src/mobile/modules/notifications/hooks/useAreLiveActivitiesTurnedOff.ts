import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

import useController from '@common/hooks/useController'

import { areLiveActivitiesTurnedOff } from '../services/bridgeLiveActivities'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectCanShowBridges = (state: AllControllersMappingType['NotificationsController']) =>
  state.settings.isEnabled && state.settings.categories.bridges

/**
 * Whether bridges would be shown on the Lock Screen if the user hadn't turned off Live
 * Activities for Ambire in the iOS settings. False when the user turned off bridge
 * notifications in the app, because then the app doesn't show them there anyway.
 */
const useAreLiveActivitiesTurnedOff = () => {
  const { state: canShowBridges } = useController('NotificationsController', selectCanShowBridges)
  const [isTurnedOff, setIsTurnedOff] = useState(areLiveActivitiesTurnedOff)

  // Read again when the app comes back, because the user may have turned them on meanwhile
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') setIsTurnedOff(areLiveActivitiesTurnedOff())
    })

    return () => subscription.remove()
  }, [])

  return canShowBridges && isTurnedOff
}

export default useAreLiveActivitiesTurnedOff
