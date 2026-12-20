import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { getConcentricRadius, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import { TABS_HEIGHT, TABS_PADDING } from '../styles'

export type TabType = 'tokens' | 'collectibles' | 'defi' | 'activity'

interface Props {
  openTab: string
  tab: TabType
  tabLabel: string
  setOpenTab: React.Dispatch<React.SetStateAction<TabType>>
  handleChangeQuery: (openTab: TabType) => void
  disabled?: boolean
  testID?: string
  style?: ViewStyle
  children?: ReactNode
}

/** One segment of the dashboard tabs. `Tabs` draws the selected segment's surface behind it */
const Tab = ({
  openTab,
  tab,
  tabLabel,
  setOpenTab,
  handleChangeQuery,
  disabled,
  testID,
  style,
  children
}: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  const isActive = openTab === tab

  return (
    <Pressable
      testID={testID}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive, disabled }}
      onPress={() => {
        if (disabled) return
        handleChangeQuery(tab)
        setOpenTab(tab)
      }}
      style={[
        flexbox.flex1,
        flexbox.center,
        // The selected segment's corners, so the keyboard focus ring is that shape on every tab
        { borderRadius: getConcentricRadius(getPillRadius(TABS_HEIGHT), TABS_PADDING) }
      ]}
    >
      {({ hovered }: any) => (
        <View style={[flexbox.directionRow, flexbox.alignCenter, style]}>
          <Text
            type="sectionHeading"
            weight={isActive ? 'semiBold' : undefined}
            color={isActive || hovered ? theme.primaryText : theme.secondaryText}
            numberOfLines={1}
          >
            {t(tabLabel)}
          </Text>
          {children}
        </View>
      )}
    </Pressable>
  )
}

export default Tab
