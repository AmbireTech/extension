import React, { useCallback } from 'react'
import { Image, Pressable, View } from 'react-native'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { DISABLED_OPACITY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from '../styles'
import { SelectProps, SelectValue } from '../types'

const formatOptionString = (optionString: string): string => {
  return optionString
    .replace(/[()]/g, '')
    .replace(/\s*,\s*/g, '-')
    .replace(/\s+/g, '-')
}

const Option = React.memo(
  ({ item, allowShrink = false }: { item: SelectValue; allowShrink?: boolean }) => {
    const { styles } = useTheme(getStyles)

    // Attempt to create a dynamic testID using the label or value if they contain a string.
    // Otherwise, default to 'undefined', and letting Playwright to assert using alternative selectors.
    const testID = `option-${
      typeof item.label === 'string'
        ? formatOptionString(item.label)
        : typeof item.value === 'string'
          ? formatOptionString(item.value)
          : undefined
    }`

    if (!item) return null
    return (
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.flex1,
          // Only shrink in menu lists (side panel / narrow sheets). On the closed select,
          // shrinking truncates token names in popup transfer / swap layouts.
          allowShrink && { minWidth: 0 }
        ]}
        testID={testID}
      >
        {!!item?.icon && typeof item?.icon !== 'string' && (
          <View style={spacings.mrTy}>{item.icon}</View>
        )}
        {!!item?.icon && typeof item?.icon === 'string' && (
          <Image source={{ uri: item.icon }} style={styles.optionIcon} />
        )}
        {/* The label can be a string or a React component. If it is a string, it will be rendered as a text element. */}
        {typeof item?.label === 'string' ? (
          <Text fontSize={14} numberOfLines={1}>
            {item.label}
          </Text>
        ) : (
          item?.label
        )}
      </View>
    )
  }
)

Option.displayName = 'Option'

const MenuOption = React.memo(
  ({
    item,
    sectionIndex,
    index,
    height,
    isSelected,
    isHighlighted,
    onPress,
    onHoverIn,
    onHoverOut,
    disabled,
    size,
    mode,
    hasRoundIcon
  }: {
    sectionIndex: number
    index: number
    item: SelectValue
    height?: number
    isSelected: boolean
    isHighlighted: boolean
    onPress: (item: SelectValue) => void
    // Stable across rows; the row builds its own call so the list does not pass a new handler
    // per row on every render, which would defeat this `React.memo`
    onHoverIn: (index: { sectionIndex: number; optionIndex: number }) => void
    onHoverOut: () => void
    disabled?: boolean
    size: SelectProps['size']
    mode: SelectProps['mode']
    hasRoundIcon?: SelectProps['hasRoundIcon']
  }) => {
    const { theme, styles } = useTheme(getStyles)

    const onPressWrapped = useCallback(() => {
      if (disabled) return

      onPress(item)
    }, [onPress, item, disabled])

    const handleHoverIn = useCallback(() => {
      !!onHoverIn && onHoverIn({ sectionIndex, optionIndex: index })
    }, [sectionIndex, index, onHoverIn])

    return (
      <Pressable
        style={[
          styles.menuOption,
          size && styles[`${size}MenuOption`],
          mode === 'select' && styles.dropdownMenuOption,
          mode === 'select' && (!!item.icon || hasRoundIcon) && styles.menuOptionWithIcon,
          mode === 'bottomSheet' && styles.sheetMenuOption,
          !!height && { height },
          isSelected && {
            backgroundColor: theme.secondaryBackground
          },
          isHighlighted &&
            !disabled && {
              backgroundColor: theme.secondaryBackground
            },
          // @ts-ignore
          disabled && !item.keepEnabledLook && { opacity: DISABLED_OPACITY, cursor: 'not-allowed' }
        ]}
        onHoverIn={handleHoverIn}
        onHoverOut={onHoverOut}
        onPress={onPressWrapped}
      >
        <Option item={item} allowShrink />
      </Pressable>
    )
  }
)

MenuOption.displayName = 'MenuOption'

export { MenuOption, Option }
