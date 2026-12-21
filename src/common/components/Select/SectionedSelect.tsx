import React, { useCallback, useEffect, useMemo, useRef } from 'react'

import EmptyListPlaceholder from './components/EmptyListPlaceholder'
import SelectContainer from './components/SelectContainer'
import { DEFAULT_SELECT_SIZE, SELECT_LIST_VIRTUALIZATION, SELECT_SIZE_TO_HEIGHT } from './styles'
import { SectionedSelectProps } from './types'
import useSelectInternal from './useSelectInternal'

const SectionedSelect = ({
  setValue,
  value,
  sections,
  menuOptionHeight,
  headerHeight,
  renderSectionHeader,
  SectionSeparatorComponent,
  stickySectionHeadersEnabled,
  emptyListPlaceholderText,
  attemptToFetchMoreOptions,
  onSearch,
  testID,
  menuPosition,
  onViewableItemsChanged,
  viewabilityConfig,
  onScrollBeginDrag,
  getSectionHeaderHeight,
  scrollToSelectedOnOpen,
  isMenuOpen: controlledIsMenuOpen,
  setIsMenuOpen,
  listRef: externalListRef,
  ...props
}: SectionedSelectProps) => {
  const selectData = useSelectInternal({
    menuOptionHeight,
    setValue,
    value,
    headerHeight,
    stickySectionHeadersEnabled,
    data: sections,
    attemptToFetchMoreOptions,
    onSearch,
    menuPosition,
    renderOption: props.renderOption,
    closeMenuOnSelect: props.closeMenuOnSelect,
    hasRoundIcon: props.hasRoundIcon,
    isMenuOpen: controlledIsMenuOpen,
    setIsMenuOpen,
    listRef: externalListRef
  })
  const {
    listRef,
    filteredData,
    renderItem,
    keyExtractor,
    handleScroll,
    handleLayout,
    isMenuOpen
  } = selectData
  const optionHeight = menuOptionHeight || SELECT_SIZE_TO_HEIGHT[props.size || DEFAULT_SELECT_SIZE]

  // A SectionList counts each section's header and (empty) footer as items too, so the
  // offsets must step over them - viewability and scrolling to an index rely on these
  const getItemLayout = useCallback(
    (_: unknown, flatIndex: number) => {
      let offset = 0
      let remaining = flatIndex

      for (const section of filteredData) {
        const sectionHeaderHeight = getSectionHeaderHeight?.(section) ?? headerHeight
        if (remaining === 0) return { length: sectionHeaderHeight, offset, index: flatIndex }
        offset += sectionHeaderHeight
        remaining -= 1

        if (remaining < section.data.length) {
          return {
            length: optionHeight,
            offset: offset + remaining * optionHeight,
            index: flatIndex
          }
        }
        offset += section.data.length * optionHeight
        remaining -= section.data.length

        if (remaining === 0) return { length: 0, offset, index: flatIndex }
        remaining -= 1
      }

      return { length: 0, offset, index: flatIndex }
    },
    [filteredData, headerHeight, getSectionHeaderHeight, optionHeight]
  )

  // A SectionList counts each section's header and footer as items, so they are stepped over
  const selectedScrollIndex = useMemo(() => {
    if (!scrollToSelectedOnOpen || !value) return undefined

    let flatIndex = 0
    for (const section of filteredData) {
      const optionIndex = section.data.findIndex((option) => option.value === value.value)
      if (optionIndex !== -1) {
        let index = flatIndex + 1 + optionIndex
        if (stickySectionHeadersEnabled) {
          // Earlier by as many items as the sticky header is tall, so it doesn't cover the option
          const stickyHeaderHeight = getSectionHeaderHeight?.(section) ?? headerHeight
          const visibleFromOffset = getItemLayout(null, index).offset - stickyHeaderHeight
          while (index > 0 && getItemLayout(null, index).offset > visibleFromOffset) index -= 1
        }

        return index > 0 ? index : undefined
      }
      flatIndex += section.data.length + 2
    }

    return undefined
  }, [
    scrollToSelectedOnOpen,
    value,
    filteredData,
    stickySectionHeadersEnabled,
    getSectionHeaderHeight,
    headerHeight,
    getItemLayout
  ])

  // Not an `initialScrollIndex`: a list holds its rows above that index unrendered until it
  // scrolls, and Android sends no scroll event when all rows fit, leaving a gap above them
  const hasScrolledToSelectedRef = useRef(false)

  useEffect(() => {
    // The list mounts each time the menu opens
    if (!isMenuOpen) hasScrolledToSelectedRef.current = false
  }, [isMenuOpen])

  // On the content size, which grows as the rows render, rather than the list's own layout
  const handleContentSizeChangeAndScrollToSelected = useCallback(
    (_: number, height: number) => {
      // A closing sheet keeps the list mounted, and clearing the search on close resizes it
      if (!isMenuOpen || hasScrolledToSelectedRef.current || height <= 0) return

      hasScrolledToSelectedRef.current = true
      if (selectedScrollIndex === undefined) return

      listRef.current
        ?.getScrollResponder()
        ?.scrollTo({ y: getItemLayout(null, selectedScrollIndex).offset, animated: false })
    },
    [isMenuOpen, selectedScrollIndex, getItemLayout, listRef]
  )

  // Memoized for the same reason `Select` memoizes its `flatListProps`: a new object
  // here defeats `React.memo` on the BottomSheet, so every render of the parent
  // re-renders every mounted row of the list.
  const sectionListProps = useMemo(
    () => ({
      ref: listRef,
      sections: filteredData as SectionedSelectProps['sections'],
      renderItem: renderItem as any,
      onLayout: handleLayout,
      onContentSizeChange: handleContentSizeChangeAndScrollToSelected,
      renderSectionHeader,
      keyExtractor,
      ...SELECT_LIST_VIRTUALIZATION,
      SectionSeparatorComponent,
      removeClippedSubviews: true,
      getItemLayout: getItemLayout as any,
      ListEmptyComponent: <EmptyListPlaceholder placeholderText={emptyListPlaceholderText} />,
      stickySectionHeadersEnabled,
      onScroll: handleScroll,
      scrollEventThrottle: 16,
      onViewableItemsChanged,
      viewabilityConfig,
      onScrollBeginDrag
    }),
    [
      listRef,
      filteredData,
      renderItem,
      handleLayout,
      handleContentSizeChangeAndScrollToSelected,
      renderSectionHeader,
      keyExtractor,
      SectionSeparatorComponent,
      getItemLayout,
      emptyListPlaceholderText,
      stickySectionHeadersEnabled,
      handleScroll,
      onViewableItemsChanged,
      viewabilityConfig,
      onScrollBeginDrag
    ]
  )

  return (
    <SelectContainer
      value={value}
      setValue={setValue}
      {...selectData}
      {...props}
      menuProps={{ ...selectData.menuProps, ...(props.menuProps || {}) }}
      id={testID}
      testID={testID}
      listRef={listRef}
      sectionListProps={sectionListProps}
    />
  )
}

export default React.memo(SectionedSelect)
