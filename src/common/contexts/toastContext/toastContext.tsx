import React, { useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import AboveSheetsOverlay from '@common/components/AboveSheetsOverlay'
import ToastComponent from '@common/components/Toast'
import { isWeb } from '@common/config/env'
import { getTopContentGap, SPACING, SPACING_TY } from '@common/styles/spacings'
import { Portal } from '@gorhom/portal'

import styles from './styles'

interface Props {
  children: React.ReactNode | React.ReactNode[]
}

export interface ToastOptions {
  timeout?: number
  type?: 'error' | 'success' | 'info' | 'warning'
  sticky?: boolean
  badge?: string
  isTypeLabelHidden?: boolean
  url?: string
}

export interface Toast extends ToastOptions {
  id: number
  text: string
}

const ToastContext = React.createContext<{
  addToast: (text: string, options?: ToastOptions) => number
  removeToast: (id: number) => void
  clearToasts: (options?: { type?: ToastOptions['type'] }) => void
}>({
  addToast: () => -1,
  removeToast: () => {},
  clearToasts: () => {}
})

const defaultOptions = {
  timeout: 8000,
  sticky: false
}

let nextToastId = 0

const ToastProvider = ({ children }: Props) => {
  const [toasts, setToasts] = useState<Toast[]>([])
  const insets = useSafeAreaInsets()

  const removeToast = useCallback((tId: number) => {
    setToasts((_toasts) => _toasts.filter((_t) => _t.id !== tId))
  }, [])

  const clearToasts = useCallback((options?: { type?: ToastOptions['type'] }) => {
    setToasts((prevToasts) => {
      if (!options?.type) return []

      return prevToasts.filter((toast) => toast.type !== options.type)
    })
  }, [])

  const addToast = useCallback(
    (text: string, options?: ToastOptions) => {
      const toast = {
        id: nextToastId++,
        text,
        ...defaultOptions,
        ...(options || {})
      }

      // Make sure that toasts won't be duplicated
      setToasts((prevToasts) => {
        const existingToast = prevToasts.find((t) => t.text === toast.text)

        const filteredPrevToasts = prevToasts.filter((t) => t.id !== existingToast?.id)

        return [...filteredPrevToasts, toast]
      })

      !toast.sticky && setTimeout(() => removeToast(toast.id), toast.timeout)

      return toast.id
    },
    [setToasts, removeToast]
  )

  // On a phone, level with the top of the screen's first card, the dashboard overview's included.
  // On web, 16 from the top, the one screen edge
  const topInset = isWeb ? SPACING : insets.top + getTopContentGap(insets.top)

  return (
    <ToastContext.Provider
      value={useMemo(
        () => ({
          addToast,
          removeToast,
          clearToasts
        }),
        [addToast, removeToast, clearToasts]
      )}
    >
      <Portal hostName="global">
        <AboveSheetsOverlay>
          <View style={[styles.container, { top: topInset }]}>
            {toasts.map(({ id, type, text, url, isTypeLabelHidden = true }) => (
              <ToastComponent
                key={id}
                id={id}
                text={text}
                type={type}
                removeToast={removeToast}
                isTypeLabelHidden={isTypeLabelHidden}
                url={url}
              />
            ))}
          </View>
        </AboveSheetsOverlay>
      </Portal>
      {children}
    </ToastContext.Provider>
  )
}

export { ToastContext, ToastProvider }
