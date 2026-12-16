import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BackHandler,
  FlatList,
  GestureResponderEvent,
  ListRenderItemInfo,
  Pressable,
  StyleSheet,
  View
} from 'react-native'

import KebabMenuIcon from '@common/assets/svg/KebabMenuIcon'
import AboveSheetsOverlay from '@common/components/AboveSheetsOverlay'
import { openBottomSheetsCount } from '@common/components/BottomSheet/bottomSheetEventStream'
import { BOTTOM_SHEET_Z_INDEX } from '@common/components/BottomSheet/styles'
import usePressedElementScreenPosition from '@common/components/BottomSheet/usePressedElementScreenPosition'
import FadeInView from '@common/components/FadeInView'
import {
  getIconButtonBackground,
  ICON_BUTTON_SIZES,
  IconButtonSurface
} from '@common/components/IconButton'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import { Portal } from '@gorhom/portal'

import DropdownSurface from './DropdownSurface'
import { MenuIcon } from './menuIcons'
import getStyles, {
  DROPDOWN_ITEM_HEIGHT,
  DROPDOWN_VERTICAL_PADDING,
  DROPDOWN_WIDTH,
  MENU_ICON_SIZE
} from './styles'

const VIEWPORT_MARGIN = 8
/** The space between the button and the menu */
const MENU_GAP = 8

/** An option of the menu, drawn like an iOS pull-down menu item */
export type DropdownItem = {
  label: string
  value: string
  /** The leading icon, one of `MENU_ICONS`, drawn in the option's color */
  icon: MenuIcon
  /** Draws the option in red, for an option that removes or deletes something */
  isDestructive?: boolean
}

interface Props {
  data: DropdownItem[]
  externalPosition?: { x: number; y: number }
  setExternalPosition?: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  onSelect: (item: DropdownItem) => void
  /** What the ⋮ circle sits on, see `IconButtonSurface` */
  buttonSurface?: IconButtonSurface
  testID?: string
}

const Dropdown: FC<Props> = ({
  data,
  externalPosition,
  setExternalPosition,
  onSelect,
  buttonSurface = 'white',
  testID
}) => {
  const DropdownButton = useRef(null)
  const { styles, theme } = useTheme(getStyles)
  const { t } = useTranslation()
  const { width: windowWidth, height: windowHeight } = useWindowSize()
  const modalRef: any = useRef(null)
  const [internalPosition, setInternalPosition] = useState({ x: 0, y: 0 })
  const getPressedElementScreenPosition = usePressedElementScreenPosition()

  const position = useMemo(
    () => externalPosition || internalPosition,
    [internalPosition, externalPosition]
  )
  const setPosition = useCallback(
    (pos: { x: number; y: number }) => {
      if (setExternalPosition) {
        setExternalPosition(pos)
      } else {
        setInternalPosition(pos)
      }
    },
    [setExternalPosition]
  )
  const closeDropdown = useCallback(() => setPosition({ x: 0, y: 0 }), [setPosition])

  const dropdownHeight = useMemo(
    () =>
      Math.max(
        0,
        Math.min(
          data.length * DROPDOWN_ITEM_HEIGHT + DROPDOWN_VERTICAL_PADDING * 2,
          windowHeight - VIEWPORT_MARGIN * 2
        )
      ),
    [data.length, windowHeight]
  )

  const isOpen = useMemo(() => position.x !== 0 || position.y !== 0, [position.x, position.y])

  // Bottom sheets are portalled into the same "global" host with a zIndex of their own, so a
  // dropdown opened from a sheet sits one step above the topmost sheet open at that time.
  // Read non-reactively, or a sheet opened later would move the dropdown above it too.
  const zIndex = useMemo(
    () =>
      isOpen && openBottomSheetsCount.value > 0
        ? BOTTOM_SHEET_Z_INDEX + (openBottomSheetsCount.value - 1) * 2 + 1
        : undefined,
    [isOpen]
  )

  // Below the button, or above it when there is no room below, so the button stays free to
  // close the menu. A menu taller than both falls back to being clamped inside the screen.
  const dropdownTop = useMemo(() => {
    const below = position.y + ICON_BUTTON_SIZES.large + MENU_GAP
    if (below + dropdownHeight <= windowHeight - VIEWPORT_MARGIN) return below

    const above = position.y - MENU_GAP - dropdownHeight
    if (above >= VIEWPORT_MARGIN) return above

    return Math.min(
      Math.max(VIEWPORT_MARGIN, position.y),
      windowHeight - dropdownHeight - VIEWPORT_MARGIN
    )
  }, [dropdownHeight, position.y, windowHeight])

  // Right edges lined up with the button, kept inside the screen on both sides
  const dropdownRight = Math.min(
    Math.max(VIEWPORT_MARGIN, windowWidth - position.x - ICON_BUTTON_SIZES.large),
    windowWidth - DROPDOWN_WIDTH - VIEWPORT_MARGIN
  )

  // close menu on click outside (web)
  useEffect(() => {
    if (!isWeb) return
    function handleClickOutside(event: MouseEvent) {
      if (position.x === 0 && position.y === 0) return
      // A press on the button toggles the menu itself, or this would close it and the press reopen it
      if ((DropdownButton.current as HTMLElement | null)?.contains?.(event.target as Node)) return

      if (modalRef.current && !modalRef.current?.contains(event.target)) {
        closeDropdown()
      }
    }
    document.addEventListener('mousedown', handleClickOutside, { passive: true })
    return () => {
      if (!isWeb) return
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [closeDropdown, position])

  // Registered after the listener of the sheet the menu is in, so Android back closes the menu first
  useEffect(() => {
    if (isWeb || !isOpen) return

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDropdown()
      return true
    })

    return () => subscription.remove()
  }, [closeDropdown, isOpen])

  // Not from `measure`, which can't tell where a sheet is on the screen. On web it ignores the CSS
  // transform that places the sheet, and on mobile the sheet is a native view of its own
  const toggleDropdown = useCallback(
    (event: GestureResponderEvent): void => {
      if (position.x !== 0 || position.y !== 0) {
        closeDropdown()
        return
      }

      if (isWeb) {
        // @ts-expect-error the ref is untyped
        DropdownButton.current.measureInWindow((x, y) => setPosition({ x, y }))
        return
      }

      setPosition(getPressedElementScreenPosition(event))
    },
    [closeDropdown, getPressedElementScreenPosition, position, setPosition]
  )

  const onItemPress = useCallback(
    (item: any): void => {
      onSelect(item)
      closeDropdown()
    },
    [closeDropdown, onSelect]
  )

  const renderItem = ({ item }: ListRenderItemInfo<DropdownItem>) => {
    const color = item.isDestructive ? theme.errorDecorative : theme.primaryText
    const { Icon, size } = item.icon
    // The icon may be drawn past its 24px slot, so every label starts at the same place
    const iconOverflow = (size - MENU_ICON_SIZE) / 2

    return (
      <Pressable onPress={() => onItemPress(item)} accessibilityRole="menuitem">
        {({ hovered }: any) => (
          <View style={[styles.item, hovered && styles.itemHovered]}>
            <View style={styles.iconSlot}>
              <Icon width={size} height={size} color={color} style={{ margin: -iconOverflow }} />
            </View>
            <Text
              fontSize={17}
              shouldScale={false}
              color={color}
              numberOfLines={1}
              style={styles.itemLabel}
            >
              {item.label}
            </Text>
          </View>
        )}
      </Pressable>
    )
  }

  return (
    <>
      <Pressable
        onPress={toggleDropdown}
        ref={DropdownButton}
        testID={testID}
        hitSlop={(44 - ICON_BUTTON_SIZES.large) / 2}
        accessibilityRole="button"
        accessibilityLabel={t('More options')}
      >
        {/* The button takes the touch, which its position on mobile is read from */}
        <View
          style={[
            styles.button,
            { backgroundColor: getIconButtonBackground(theme, buttonSurface) }
          ]}
          pointerEvents="none"
        >
          <KebabMenuIcon width={20} height={20} color={theme.secondaryText} />
        </View>
      </Pressable>
      {isOpen && (
        <Portal hostName="global">
          {/* Native sheets present in their own window, which a z-index can't draw above */}
          <AboveSheetsOverlay>
            {/* On mobile a tap outside the menu lands here and only closes the menu, as touches in a */}
            {/* native sheet and on its dimmed area never reach the app's own views */}
            {!isWeb && (
              <FadeInView style={StyleSheet.absoluteFill}>
                <Pressable
                  onPress={closeDropdown}
                  style={styles.backdrop}
                  accessibilityLabel={t('Close')}
                />
              </FadeInView>
            )}
            <View
              style={[
                styles.dropdown,
                {
                  right: dropdownRight,
                  top: dropdownTop,
                  zIndex
                }
              ]}
              ref={modalRef}
            >
              <DropdownSurface>
                <FlatList
                  data={data}
                  renderItem={renderItem}
                  keyExtractor={(item) => item.value}
                  style={{ maxHeight: dropdownHeight }}
                  contentContainerStyle={styles.list}
                />
              </DropdownSurface>
            </View>
          </AboveSheetsOverlay>
        </Portal>
      )}
    </>
  )
}

export default React.memo(Dropdown)
