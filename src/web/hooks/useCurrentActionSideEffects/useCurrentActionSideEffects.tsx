import { useContext, useEffect } from 'react'

import { ControllersStateLoadedContext } from '@common/contexts/controllersStateLoadedContext'
import useController from '@common/hooks/useController'
import useShouldRenderRequestInPanel from '@common/hooks/useShouldRenderRequestInPanel'
import { AUTH_STATUS } from '@common/modules/auth/constants/authStatus'
import useAuth from '@common/modules/auth/hooks/useAuth'
import { getUiType } from '@common/utils/uiType'
import { closeCurrentWindow } from '@web/extension-services/background/webapi/window'

const { isRequestWindow } = getUiType()

const useCurrentActionSideEffects = () => {
  const { authStatus } = useAuth()
  const keystoreState = useController('KeystoreController').state
  const {
    state: { currentUserRequest, pendingUserRequests },
    dispatch: requestsDispatch
  } = useController('RequestsController')
  const hasPendingUserRequest = !!pendingUserRequests?.some((p) => !p.isClosed)
  const { areAllControllerStatesLoaded } = useContext(ControllersStateLoadedContext)
  const shouldRenderRequestInPanel = useShouldRenderRequestInPanel()

  useEffect(() => {
    if (!areAllControllerStatesLoaded) return

    if (
      (keystoreState.isReadyToStoreKeys && !keystoreState.isUnlocked) ||
      authStatus === AUTH_STATUS.NOT_AUTHENTICATED
    )
      return

    // The view that renders requests resolves the unlock request once the wallet is unlocked - the
    // request window, or the side panel when it is open, as then no request window is opened.
    // Otherwise the request stays pending, with no screen to open it on. (With panels open in
    // several windows, each resolves it - the request is gone after the first, so the rest no-op.)
    const isRequestSurface = isRequestWindow || shouldRenderRequestInPanel

    if (isRequestSurface && currentUserRequest) {
      if (currentUserRequest.kind === 'unlock') {
        requestsDispatch({
          type: 'method',
          params: {
            method: 'resolveUserRequest',
            args: [null, currentUserRequest.id]
          }
        })
      }
    }
  }, [
    currentUserRequest,
    areAllControllerStatesLoaded,
    authStatus,
    requestsDispatch,
    keystoreState.isReadyToStoreKeys,
    keystoreState.isUnlocked,
    shouldRenderRequestInPanel
  ])

  useEffect(() => {
    if (!areAllControllerStatesLoaded) return

    // The window waits while an app's transaction is built, as it shows a loader meanwhile
    const timeoutId = setTimeout(() => {
      if (isRequestWindow && !currentUserRequest && !hasPendingUserRequest)
        void closeCurrentWindow()
    }, 1000)

    return () => clearTimeout(timeoutId)
  }, [currentUserRequest, hasPendingUserRequest, areAllControllerStatesLoaded])
}

export default useCurrentActionSideEffects
