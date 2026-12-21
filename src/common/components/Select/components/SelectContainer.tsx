import React, { FC, ReactNode, useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FlatList,
  FlatListProps,
  SectionList,
  SectionListProps,
  TextInput,
  View
} from 'react-native'

import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import IS_SHEET_HEADER_FLOATING from '@common/components/BottomSheet/isSheetHeaderFloating'
import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import spacings, { FIELD_LABEL_GAP } from '@common/styles/spacings'

import getStyles, { DEFAULT_SELECT_SIZE } from '../styles'
import { CommonSelectProps, RenderSelectedOptionParams } from '../types'
import useSelectInternal from '../useSelectInternal'
import BottomSheetContainer from './BottomSheetContainer'
import MenuContainer from './MenuContainer'
import SelectedMenuOption from './SelectedMenuOption'

/** The menu search pill: 12 in from the menu's 30 corners, concentric with them (18 + 12) */
const MENU_SEARCH_HEIGHT = 36

type Props = CommonSelectProps &
  ReturnType<typeof useSelectInternal> & {
    children?: React.ReactNode
    listRef?: React.Ref<any>
    sectionListProps?: SectionListProps<any, any> & { ref?: React.Ref<any> }
    flatListProps?: FlatListProps<any> & { ref?: React.Ref<any> }
    renderHeaderChildren?: ({}: RenderSelectedOptionParams) => ReactNode
  }

const SelectContainer: FC<Props> = ({
  id,
  label,
  bottomSheetTitle,
  value,
  clearValue,
  placeholder,
  containerStyle,
  selectBorderWrapperStyle,
  selectStyle,
  hoveredSelectStyle,
  labelStyle,
  menuStyle,
  disabled,
  withSearch = true,
  withClearButton,
  searchPlaceholder,
  isMenuOpen,
  selectRef,
  menuProps,
  menuLeftHorizontalOffset,
  menuRef,
  toggleMenu,
  control,
  children,
  size = DEFAULT_SELECT_SIZE,
  hasRoundIcon,
  mode = isMobile ? 'bottomSheet' : 'select',
  testID,
  renderSelectedOption,
  setIsMenuOpen,
  listRef,
  sectionListProps,
  flatListProps,
  renderHeaderChildren,
  menuHeader,
  onBottomSheetClosed,
  isBottomSheetFullHeight,
  renderBottomSheetFooter,
  withBottomSheetBackButton = true
}) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)
  const searchInputRef = useRef<TextInput | null>(null)

  const setInputRef = useCallback((ref: TextInput | null) => {
    if (ref) searchInputRef.current = ref
  }, [])

  // The close button must close, never toggle - a second tap while the sheet is
  // still animating out would otherwise reopen it.
  const closeMenu = useCallback(() => setIsMenuOpen(false), [setIsMenuOpen])

  // Workaround for auto-focusing the Search input when it's rendered inside the BottomSheet.
  // If we try to enable it via the <Search autoFocus /> prop, a layout shift occurs beneath the BottomSheet.
  // This is most likely due to the BottomSheet's absolute positioning - when it starts opening,
  // it's positioned outside of the viewport along with the Search input.
  useEffect(() => {
    if (isMenuOpen && mode === 'bottomSheet' && isWeb) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 300)
    }
  }, [isMenuOpen, mode])

  // Memoize the BottomSheet header so its JSX reference is stable across
  // renders when inputs don't change. Without this, every SelectContainer
  // render passes a new `HeaderComponent` element to `BottomSheetContainer`,
  // which defeats `React.memo` on the inner `BottomSheet` and feeds the
  // nested-Portal infinite-update loop.
  const bottomSheetHeader = useMemo(
    () => (
      <View>
        <ModalHeader
          title={bottomSheetTitle}
          handleClose={withBottomSheetBackButton ? closeMenu : undefined}
        />
        {renderHeaderChildren?.({ toggleMenu, setIsMenuOpen, isMenuOpen, selectRef })}
        {!!withSearch && (
          <Search
            placeholder={searchPlaceholder || t('Search...')}
            autoFocus={false}
            setInputRef={setInputRef}
            control={control}
            // A floating sheet header pads itself below the search
            containerStyle={IS_SHEET_HEADER_FLOATING ? spacings.mb0 : spacings.mb}
          />
        )}
        {menuHeader}
      </View>
    ),
    [
      menuHeader,
      bottomSheetTitle,
      withBottomSheetBackButton,
      closeMenu,
      toggleMenu,
      renderHeaderChildren,
      setIsMenuOpen,
      isMenuOpen,
      selectRef,
      withSearch,
      searchPlaceholder,
      t,
      setInputRef,
      control
    ]
  )

  // Memoized like the header, so the BottomSheet only re-renders when the footer changes
  const bottomSheetFooter = useMemo(
    () => renderBottomSheetFooter?.({ toggleMenu, setIsMenuOpen, isMenuOpen, selectRef }),
    [renderBottomSheetFooter, toggleMenu, setIsMenuOpen, isMenuOpen, selectRef]
  )

  return (
    <View style={[styles.selectContainer, containerStyle]} testID={testID}>
      {!!label && (
        // The label of a text field: 14 medium, 6 above the select and 16 in
        <Text
          appearance="secondaryText"
          fontSize={14}
          weight="medium"
          style={[spacings.ph, { marginBottom: FIELD_LABEL_GAP }, labelStyle]}
        >
          {label}
        </Text>
      )}
      {renderSelectedOption ? (
        renderSelectedOption({ toggleMenu, setIsMenuOpen, isMenuOpen, selectRef })
      ) : (
        <SelectedMenuOption
          disabled={disabled}
          clearValue={clearValue}
          isMenuOpen={isMenuOpen}
          selectRef={selectRef}
          toggleMenu={toggleMenu}
          value={value}
          withClearButton={withClearButton}
          placeholder={placeholder}
          selectBorderWrapperStyle={selectBorderWrapperStyle}
          selectStyle={selectStyle}
          hoveredSelectStyle={hoveredSelectStyle}
          size={size}
          hasRoundIcon={hasRoundIcon}
        />
      )}

      {mode === 'select' ? (
        isMenuOpen && (
          <MenuContainer
            menuRef={menuRef}
            menuStyle={menuStyle}
            menuProps={menuProps}
            menuLeftHorizontalOffset={menuLeftHorizontalOffset}
          >
            {!!withSearch && menuProps.position === 'bottom' && (
              <Search
                placeholder={searchPlaceholder || t('Search...')}
                autoFocus
                control={control}
                height={MENU_SEARCH_HEIGHT}
                // 12 in from the menu's corners, concentric with them, and 8 above the options. The
                // menu pads its top
                containerStyle={{ ...spacings.phSm, ...spacings.pbTy }}
              />
            )}
            {menuHeader}
            {sectionListProps ? (
              <SectionList {...sectionListProps} />
            ) : flatListProps ? (
              <FlatList {...flatListProps} />
            ) : (
              children
            )}
            {!!withSearch && menuProps.position === 'top' && (
              <Search
                placeholder={searchPlaceholder || t('Search...')}
                autoFocus
                control={control}
                height={MENU_SEARCH_HEIGHT}
                // The menu pads its bottom
                containerStyle={{ ...spacings.ptTy, ...spacings.phSm }}
              />
            )}
          </MenuContainer>
        )
      ) : (
        <BottomSheetContainer
          id={id}
          isMenuOpen={isMenuOpen}
          setIsMenuOpen={setIsMenuOpen}
          contentRef={listRef}
          sectionListProps={sectionListProps}
          flatListProps={flatListProps}
          HeaderComponent={bottomSheetHeader}
          FooterComponent={bottomSheetFooter}
          onBottomSheetClosed={onBottomSheetClosed}
          isFullHeight={isBottomSheetFullHeight}
        >
          {children}
        </BottomSheetContainer>
      )}
    </View>
  )
}

export default React.memo(SelectContainer)
