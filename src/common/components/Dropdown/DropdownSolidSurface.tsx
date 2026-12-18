import React, { FC, ReactNode } from 'react'
import { View } from 'react-native'

import useTheme from '@common/hooks/useTheme'

import { DROPDOWN_BORDER_RADIUS } from './styles'

type Props = { children: ReactNode }

/** The solid panel of the menu, where there is no native Liquid Glass (Android, web, iOS < 26) */
const DropdownSolidSurface: FC<Props> = ({ children }) => {
  const { theme } = useTheme()

  return (
    <View
      style={{
        borderRadius: DROPDOWN_BORDER_RADIUS,
        backgroundColor: theme.primaryBackground,
        borderWidth: 0.5,
        borderColor: theme.primaryBorder,
        // The soft drop shadow of an iOS menu
        shadowColor: theme.shadowPrimary,
        shadowOpacity: 0.18,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 12
      }}
    >
      <View style={{ borderRadius: DROPDOWN_BORDER_RADIUS, overflow: 'hidden' }}>{children}</View>
    </View>
  )
}

export default React.memo(DropdownSolidSurface)
