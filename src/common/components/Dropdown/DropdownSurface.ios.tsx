import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import React, { FC, ReactNode } from 'react'

import useTheme from '@common/hooks/useTheme'
import { THEME_TYPES } from '@common/styles/themeConfig'

import SolidSurface from './DropdownSolidSurface'
import { DROPDOWN_BORDER_RADIUS } from './styles'

type Props = { children: ReactNode }

// A runtime constant: Liquid Glass exists from iOS 26 on
const liquidGlassAvailable = isLiquidGlassAvailable()

const GLASS_STYLE = { borderRadius: DROPDOWN_BORDER_RADIUS, overflow: 'hidden' as const }

/**
 * The Liquid Glass panel of the system's pull-down menus, in the app's theme rather than the
 * system's. Older iOS, which has no Liquid Glass, gets the solid panel.
 */
const DropdownSurface: FC<Props> = ({ children }) => {
  const { themeType } = useTheme()

  if (!liquidGlassAvailable) return <SolidSurface>{children}</SolidSurface>

  return (
    <GlassView
      glassEffectStyle="regular"
      colorScheme={themeType === THEME_TYPES.DARK ? 'dark' : 'light'}
      style={GLASS_STYLE}
    >
      {children}
    </GlassView>
  )
}

export default React.memo(DropdownSurface)
