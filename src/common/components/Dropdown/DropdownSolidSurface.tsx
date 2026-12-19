import React, { FC, ReactNode } from 'react'
import { View } from 'react-native'

import useTheme from '@common/hooks/useTheme'

import { DROPDOWN_BORDER_RADIUS, getMenuPanelStyle } from './styles'

type Props = { children: ReactNode }

/** The solid panel of the menu, where there is no native Liquid Glass (Android, web, iOS < 26) */
const DropdownSolidSurface: FC<Props> = ({ children }) => {
  const { theme } = useTheme()

  return (
    <View style={getMenuPanelStyle(theme)}>
      <View style={{ borderRadius: DROPDOWN_BORDER_RADIUS, overflow: 'hidden' }}>{children}</View>
    </View>
  )
}

export default React.memo(DropdownSolidSurface)
