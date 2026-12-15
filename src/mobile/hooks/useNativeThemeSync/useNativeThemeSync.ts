import { useEffect } from 'react'
import { Appearance, StatusBar } from 'react-native'

import { isiOS } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import { THEME_TYPES } from '@common/styles/theme/types'

/**
 * Mirrors the in-app theme onto the parts of the UI that the OS owns: the
 * appearance the native side resolves its resources with (iOS asset catalogs and
 * status bar text, Android DayNight resources) and the status bar content color.
 *
 * Without it both stay in the system's appearance for the whole session, so a
 * light in-app theme on a dark system ends up with white status bar icons on our
 * white background (and vice versa).
 *
 * Applied only once the splash screen is gone. The splash is rendered by the OS
 * before any JS runs, so it always follows the system appearance - overriding
 * ours earlier would recolor it (and the status bar above it) mid-flight.
 *
 * Returns the status bar style the native stack screens must declare on iOS, or
 * `undefined` to leave them on the system appearance. There a pushed screen decides
 * the style, not `StatusBar`, and by default it reads a trait that may still be the
 * system's - white icons on a light in-app theme.
 */
const useNativeThemeSync = (isSplashHidden: boolean) => {
  const { themeType, selectedThemeType } = useTheme()

  useEffect(() => {
    if (!isSplashHidden) return

    // `unspecified` restores following the system. Passing the resolved theme instead would mask
    // the system value from `useColorScheme`, freezing the "System" option on whatever it was
    // applied with until the next app start.
    Appearance.setColorScheme(selectedThemeType === THEME_TYPES.SYSTEM ? 'unspecified' : themeType)

    // On iOS the native stack screens own the status bar style (the value returned below), so
    // `StatusBar` would have no effect there.
    if (isiOS) return

    StatusBar.setBarStyle(themeType === THEME_TYPES.DARK ? 'light-content' : 'dark-content', true)
  }, [isSplashHidden, selectedThemeType, themeType])

  if (!isiOS || !isSplashHidden) return undefined

  return themeType === THEME_TYPES.DARK ? 'light' : 'dark'
}

export default useNativeThemeSync
