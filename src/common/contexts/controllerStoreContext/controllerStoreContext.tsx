import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { ErrorRef } from '@ambire-common/interfaces/eventEmitter'
import { ToastOptions } from '@common/contexts/toastContext'
import useToast from '@common/hooks/useToast'
import eventBus from '@common/services/event/eventBus'
import { playHaptic } from '@common/services/haptics'

import { ControllerHelpersStore } from './controllerHelpersStore'
import { ControllerStore } from './controllerStore'
import { SubscriptionManager } from './subscriptionManager'
import { controllerStoreContextDefaults, ControllerStoreContextReturnType } from './types'

import type EventEmitter from '@ambire-common/controllers/eventEmitter/eventEmitter'

// Most controller errors come from background work the user didn't start, so only failures
// of the signing controllers vibrate (e.g. a transaction that couldn't be sent). A rejection on
// a hardware wallet comes as `expected`, not `major`, as the user chose it
const CONTROLLERS_WITH_ERROR_HAPTIC = ['SignAccountOpController', 'SignMessageController']

export const ControllerStoreContext = createContext<ControllerStoreContextReturnType>(
  controllerStoreContextDefaults
)

export const ControllerStoreProvider: React.FC<{
  children: React.ReactNode
  withErrorToasts?: boolean
}> = ({ children, withErrorToasts = false }) => {
  const { addToast } = useToast()
  const ctrlOnUpdateIsDirtyFlags = useRef<Record<string, boolean>>({})
  const [isStoreReady, setIsStoreReady] = useState(false)
  const [isReadyToLoadRoutes, setIsReadyToLoadRoutes] = useState(false)

  const [controllerStore] = useState(
    () =>
      new ControllerStore({
        onReady: () => {
          setIsStoreReady(true)
        },
        onReadyToLoadRoutes: () => {
          setIsReadyToLoadRoutes(true)
        }
      })
  )

  const [stateSubscriptionManager] = useState(() => new SubscriptionManager())
  // The helpers are merged shallowly into a fresh object on every update and are read
  // without selectors, so every reference differs and the deep comparison is the only
  // thing keeping an update that carried no change from re-rendering.
  const [helpersSubscriptionManager] = useState(() => new SubscriptionManager())

  const [controllerHelpersStore] = useState(() => new ControllerHelpersStore())

  const debounceControllerUpdates = useCallback(
    (ctrlName: string, ctrl: EventEmitter, forceEmit?: boolean): 'DEBOUNCED' | 'EMITTED' => {
      if (forceEmit) {
        try {
          eventBus.emit(ctrlName, ctrl.toJSON(), forceEmit)
        } catch (error) {
          console.error(error)
        }
        controllerStore.update(ctrlName as any, ctrl, forceEmit)

        return 'EMITTED'
      }

      if (ctrlOnUpdateIsDirtyFlags.current[ctrlName]) return 'DEBOUNCED'
      ctrlOnUpdateIsDirtyFlags.current[ctrlName] = true
      // Debounce multiple emits in the same tick and only execute one of them
      setTimeout(() => {
        if (ctrlOnUpdateIsDirtyFlags.current[ctrlName]) {
          eventBus.emit(ctrlName, ctrl.toJSON(), forceEmit)
          controllerStore.update(ctrlName as any, ctrl, forceEmit)
        }
        ctrlOnUpdateIsDirtyFlags.current[ctrlName] = false
      }, 0)

      return 'EMITTED'
    },
    [controllerStore]
  )

  // The store listens for controller states from its own constructor, so a state
  // emitted while the controllers are still being built is not dropped. Only the
  // teardown belongs in an effect.
  useEffect(() => () => controllerStore.destroy(), [controllerStore])

  useEffect(() => {
    const onError = (newState: { errors: ErrorRef[]; controller: string }) => {
      const lastError = newState.errors[newState.errors.length - 1]
      if (lastError) {
        if (lastError.level !== 'silent')
          if (withErrorToasts) {
            // Most of the errors incoming are descriptive and tend to be long,
            // so keep a longer timeout to give the user enough time to read them.
            addToast(lastError.message, { timeout: 12000, type: 'error' })
            if (
              lastError.level === 'major' &&
              CONTROLLERS_WITH_ERROR_HAPTIC.includes(newState.controller)
            ) {
              playHaptic('error')
            }
          }

        console.error(`Error in ${newState.controller} controller: ${lastError.message}`)
      }
    }

    eventBus.addEventListener('error', onError)

    return () => eventBus.removeEventListener('error', onError)
  }, [addToast, withErrorToasts])

  useEffect(() => {
    const onAddToast = ({ text, options }: { text: string; options: ToastOptions }) =>
      addToast(text, options)

    eventBus.addEventListener('addToast', onAddToast)

    return () => eventBus.removeEventListener('addToast', onAddToast)
  }, [addToast])

  return (
    <ControllerStoreContext.Provider
      value={useMemo(
        () => ({
          controllerStore,
          controllerHelpersStore,
          stateSubscriptionManager,
          helpersSubscriptionManager,
          isStoreReady,
          isReadyToLoadRoutes,
          debounceControllerUpdates
        }),
        [
          controllerStore,
          controllerHelpersStore,
          stateSubscriptionManager,
          helpersSubscriptionManager,
          isStoreReady,
          isReadyToLoadRoutes,
          debounceControllerUpdates
        ]
      )}
    >
      {children}
    </ControllerStoreContext.Provider>
  )
}
