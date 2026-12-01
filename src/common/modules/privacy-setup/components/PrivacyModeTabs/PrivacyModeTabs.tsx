import React, { FC, useMemo } from 'react'
import { View, ViewStyle } from 'react-native'

import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

import getStyles from './styles'

type Props = {
  selectedTab: PrivacyMode
  onTabChange: (tab: PrivacyMode) => void
  style?: ViewStyle
}

/** Switches the privacy setup between the default, max privacy and custom modes */
const PrivacyModeTabs: FC<Props> = ({ selectedTab, onTabChange, style }) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)

  const tabs = useMemo(
    () => [
      { id: 'default' as const, label: t('Default') },
      { id: 'max' as const, label: t('Max privacy') },
      { id: 'custom' as const, label: t('Custom') }
    ],
    [t]
  )

  return (
    <View style={[styles.container, style]} accessibilityRole="tablist">
      {tabs.map(({ id, label }) => {
        const isSelected = selectedTab === id

        return (
          <HoverablePressable
            key={id}
            testID={`privacy-mode-tab-${id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onTabChange(id)}
            style={[styles.tab, isSelected && styles.selectedTab]}
          >
            <Text
              fontSize={12}
              weight={isSelected ? 'semiBold' : 'medium'}
              appearance={isSelected ? 'primaryText' : 'secondaryText'}
              numberOfLines={1}
            >
              {label}
            </Text>
          </HoverablePressable>
        )
      })}
    </View>
  )
}

export default React.memo(PrivacyModeTabs)
