import { useCallback } from 'react'

import useController from '@common/hooks/useController'

import { SafeOwnerChange } from './helpers'

/**
 * Adds a request for each owner change of a Safe, one per network. Allowed for a Safe that
 * isn't selected: the user is asked once to switch to it, see the RequestsController.
 */
const useAddSafeOwnerChangeRequests = (accountAddr: string) => {
  const { dispatch: requestsDispatch } = useController('RequestsController')

  return useCallback(
    (changes: SafeOwnerChange[]) => {
      // In order, so if the Safe isn't selected the first request asks to switch to it and the
      // others wait for that same switch
      changes.forEach(({ chainId, calls }) => {
        requestsDispatch({
          type: 'method',
          params: {
            method: 'build',
            args: [
              {
                type: 'calls',
                params: {
                  allowAccountSwitch: true,
                  userRequestParams: { calls, meta: { chainId, accountAddr } }
                }
              }
            ]
          }
        })
      })
    },
    [accountAddr, requestsDispatch]
  )
}

export default useAddSafeOwnerChangeRequests
