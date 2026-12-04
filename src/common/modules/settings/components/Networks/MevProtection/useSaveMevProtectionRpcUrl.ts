import { useCallback } from 'react'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import useController from '@common/hooks/useController'

const selectUpdateNetworkStatus = (state: AllControllersMappingType['NetworksController']) =>
  state.statuses.updateNetwork

/**
 * Saves the MEV protection URL of a network right away, e.g. once the user picks a service.
 * An open Edit network form closes once it's saved, as the form closes on any saved change.
 */
const useSaveMevProtectionRpcUrl = (chainId: bigint) => {
  const { state: updateNetworkStatus, dispatch: networksDispatch } = useController(
    'NetworksController',
    selectUpdateNetworkStatus
  )

  const saveMevProtectionRpcUrl = useCallback(
    (mevProtectionRpcUrl: string | undefined) => {
      networksDispatch({
        type: 'method',
        params: {
          method: 'updateNetwork',
          // An empty string turns it off. Undefined would be dropped on the way to the controller
          args: [{ mevProtectionRpcUrl: mevProtectionRpcUrl || '' }, chainId]
        }
      })
    },
    [chainId, networksDispatch]
  )

  return { saveMevProtectionRpcUrl, isSaving: updateNetworkStatus !== 'INITIAL' }
}

export default useSaveMevProtectionRpcUrl
