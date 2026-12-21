import { createContext, RefObject, useContext, useMemo } from 'react'

import { SHEET_PADDING } from '@common/styles/spacings'

type BottomSheetContextValue = {
  isInsideBottomSheet: boolean
  /** Whether the sheet the content sits in is currently up. */
  isOpen: boolean
  /** Whether the sheet was opened from another sheet, which it returns to when closed. */
  isNested: boolean
  /** Closes the sheet. Missing when the sheet can't be closed by the user. */
  close?: () => void
  /** The portal host in the sheet's fixed header, where the header row renders. */
  headerHostName?: string
  /** Whether that header floats over the content, spacing itself from it. */
  isHeaderFloating?: boolean
  /** Tells the sheet its header row has no title, so only the row's buttons float over the content. */
  setIsHeaderRowTitleless?: (isTitleless: boolean) => void
  /**
   * Where the sheet's top-left corner is on screen. Touches in a native sheet are reported
   * relative to the sheet, so this turns them into screen coordinates.
   */
  screenOffsetRef?: RefObject<{ x: number; y: number }>
  /** The sheet's side padding, which content that turns it off applies to its own parts. */
  sidePadding?: number
}

export const BottomSheetContext = createContext<BottomSheetContextValue>({
  isInsideBottomSheet: false,
  isOpen: false,
  isNested: false
})

export const useIsInsideBottomSheet = () => useContext(BottomSheetContext).isInsideBottomSheet

/**
 * Whether the sheet the caller sits in is open. Sheet content mounts with the screen, so
 * anything that must happen as the sheet comes up waits for this, not for its own mount.
 */
export const useIsBottomSheetOpen = () => useContext(BottomSheetContext).isOpen

/** The sheet the caller sits in: whether it is nested and how to close it. */
export const useBottomSheet = () => useContext(BottomSheetContext)

/**
 * The side padding of the sheet the caller sits in: 12 in a sheet, 16 in a centered card.
 * For content that turns the sheet's padding off to pad its parts (a full-width footer) itself.
 */
export const useBottomSheetSidePadding = () =>
  useContext(BottomSheetContext).sidePadding ?? SHEET_PADDING

/** Memoized so the content below does not re-render on every render of the sheet. */
export const useBottomSheetContextValue = (
  isOpen: boolean,
  isNested = false,
  close?: () => void,
  headerHostName?: string,
  isHeaderFloating?: boolean,
  setIsHeaderRowTitleless?: (isTitleless: boolean) => void,
  screenOffsetRef?: RefObject<{ x: number; y: number }>,
  sidePadding?: number
): BottomSheetContextValue =>
  useMemo(
    () => ({
      isInsideBottomSheet: true,
      isOpen,
      isNested,
      close,
      headerHostName,
      isHeaderFloating,
      setIsHeaderRowTitleless,
      screenOffsetRef,
      sidePadding
    }),
    [
      isOpen,
      isNested,
      close,
      headerHostName,
      isHeaderFloating,
      setIsHeaderRowTitleless,
      screenOffsetRef,
      sidePadding
    ]
  )
