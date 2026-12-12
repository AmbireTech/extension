import React, { FC, memo, useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { View } from 'react-native'

import Search from '@common/components/Search'
import { SectionedSelect } from '@common/components/Select'
import {
  RenderSelectedOptionParams,
  SectionedSelectProps,
  SelectValue
} from '@common/components/Select/types'
import { useTranslation } from '@common/config/localization'
import useSettingsSearch, {
  SettingsSearchResult
} from '@common/modules/settings/hooks/useSettingsSearch'

import SettingsSearchResultLabel from './SettingsSearchResultLabel'
import { SETTINGS_SEARCH_INPUT_HEIGHT } from './styles'
import { SettingsSearchProps } from './types'

type SettingsSearchOption = SelectValue & { result: SettingsSearchResult }

/**
 * A settings search input with the matching pages and rows in a `Select` dropdown, so the arrow
 * keys, Tab, Enter and Escape work like in every other dropdown of the app
 */
const SettingsSearch: FC<SettingsSearchProps> = ({ children, style }) => {
  const { t } = useTranslation()
  const { control, watch, getValues, setValue } = useForm({ defaultValues: { search: '' } })
  const search = watch('search')
  const { results, openResult } = useSettingsSearch(search)
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // Opens the dropdown as the user types and closes it once the search is cleared
  useEffect(() => {
    const subscription = watch(({ search: value }) => setIsMenuOpen(!!value?.trim()))

    return () => subscription.unsubscribe()
  }, [watch])

  // Brings back the results that a click outside or Escape closed
  const handleFocus = useCallback(() => {
    if (getValues('search').trim()) setIsMenuOpen(true)
  }, [getValues])

  const sections: SectionedSelectProps['sections'] = useMemo(
    () => [
      {
        key: 'default',
        data: results.map(
          (result): SettingsSearchOption => ({
            value: result.id,
            label: <SettingsSearchResultLabel result={result} />,
            result
          })
        )
      }
    ],
    [results]
  )

  const handleSelect = useCallback(
    async (option: SelectValue) => {
      setValue('search', '')
      await openResult((option as SettingsSearchOption).result)
    },
    [setValue, openResult]
  )

  const renderSelectedOption = useCallback(
    ({ selectRef }: RenderSelectedOptionParams) => (
      <View ref={selectRef}>
        <Search
          control={control}
          placeholder={t('Search settings')}
          height={SETTINGS_SEARCH_INPUT_HEIGHT}
          onFocus={handleFocus}
          testID="settings-search-input"
        />
      </View>
    ),
    [control, t, handleFocus]
  )

  return (
    <View style={style}>
      <SectionedSelect
        value={null}
        setValue={handleSelect}
        sections={sections}
        headerHeight={0}
        withSearch={false}
        menuPosition="bottom"
        isMenuOpen={isMenuOpen}
        setIsMenuOpen={setIsMenuOpen}
        renderSelectedOption={renderSelectedOption}
        emptyListPlaceholderText={t('No settings found')}
        testID="settings-search"
      />
      {children}
    </View>
  )
}

export default memo(SettingsSearch)
