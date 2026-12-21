import React, { useMemo } from 'react'

import EmptyListPlaceholder from './components/EmptyListPlaceholder'
import SelectContainer from './components/SelectContainer'
import { SELECT_LIST_VIRTUALIZATION } from './styles'
import { SectionedSelectProps, SelectProps } from './types'
import useSelectInternal from './useSelectInternal'

const Select = ({
  setValue,
  value,
  options,
  testID,
  menuOptionHeight,
  attemptToFetchMoreOptions,
  emptyListPlaceholderText,
  onSearch,
  ...props
}: SelectProps) => {
  const data = useMemo(
    () => [{ data: options, title: '', key: 'default' }] as SectionedSelectProps['sections'],
    [options]
  )
  const selectData = useSelectInternal({
    value,
    setValue,
    data,
    menuOptionHeight,
    attemptToFetchMoreOptions,
    mode: props.mode,
    onSearch,
    renderOption: props.renderOption,
    closeMenuOnSelect: props.closeMenuOnSelect,
    hasRoundIcon: props.hasRoundIcon
  })
  const {
    listRef,
    filteredData,
    renderItem,
    keyExtractor,
    getItemLayout,
    handleLayout,
    handleScroll
  } = selectData

  const flatListProps = useMemo(
    () => ({
      ref: listRef,
      data: filteredData?.[0]?.data || [],
      renderItem: renderItem as any,
      keyExtractor,
      onLayout: handleLayout,
      ...SELECT_LIST_VIRTUALIZATION,
      removeClippedSubviews: true,
      getItemLayout,
      ListEmptyComponent: <EmptyListPlaceholder placeholderText={emptyListPlaceholderText} />,
      onScroll: handleScroll,
      scrollEventThrottle: 16
    }),
    [
      listRef,
      filteredData,
      renderItem,
      keyExtractor,
      handleLayout,
      getItemLayout,
      handleScroll,
      emptyListPlaceholderText
    ]
  )

  return (
    <SelectContainer
      value={value}
      {...selectData}
      {...props}
      menuProps={{ ...selectData.menuProps, ...(props.menuProps || {}) }}
      id={testID}
      testID={testID}
      listRef={listRef}
      flatListProps={flatListProps}
    />
  )
}

export default React.memo(Select)
