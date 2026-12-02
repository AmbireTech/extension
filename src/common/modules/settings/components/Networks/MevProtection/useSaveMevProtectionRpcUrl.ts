import { useCallback } from 'react'

import useController from '@common/hooks/useController'

/**
 * Saves the MEV protection URL of a network right away, e.g. once the user picks a service.
 * An open Edit network form closes once it's saved, as the form closes on any saved change.
 */
const useSaveMevProtectionRpcUrl = (chainId: bigint) => {
  const {
    state: { statuses },
    dispatch: networksDispatch
  } = useController('NetworksController')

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

  return { saveMevProtectionRpcUrl, isSaving: statuses.updateNetwork !== 'INITIAL' }
}

export default useSaveMevProtectionRpcUrl
