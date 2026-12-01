import React, { FC, memo, useCallback, useDeferredValue, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { Keyboard, View } from 'react-native'

import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useSettingsSearch, {
  SettingsSearchResult
} from '@common/modules/settings/hooks/useSettingsSearch'
import flexbox from '@common/styles/utils/flexbox'

import SettingsSearchResultLabel from './SettingsSearchResultLabel'
import getStyles, { SETTINGS_SEARCH_INPUT_HEIGHT } from './styles'
import { SettingsSearchProps } from './types'

interface ResultRowProps {
  result: SettingsSearchResult
  onPress: (result: SettingsSearchResult) => void
}

const SettingsSearchResultRow: FC<ResultRowProps> = ({ result, onPress }) => {
  const { theme, styles } = useTheme(getStyles)
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    // The same colors as the settings links that the results replace
    values: { from: theme.primaryBackground, to: theme.secondaryBackground }
  })
  const handlePress = useCallback(() => onPress(result), [onPress, result])

  return (
    <AnimatedPressable
      testID={`settings-search-result-${result.id}`}
      // A row, like the web dropdown options, so the label stretches across and not down
      style={[styles.result, flexbox.directionRow, animStyle]}
      onPress={handlePress}
      {...bindAnim}
    >
      <SettingsSearchResultLabel result={result} />
    </AnimatedPressable>
  )
}

const MemoizedSettingsSearchResultRow = memo(SettingsSearchResultRow)

/**
 * A settings search input that shows the matching pages and rows in place of the `children`
 * while the search has text, like the search in the phone settings.
 */
const SettingsSearch: FC<SettingsSearchProps> = ({ children, style }) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)
  const { control, watch, setValue } = useForm({ defaultValues: { search: '' } })
  const search = watch('search')
  // Builds the results at a low priority, so the input keeps up with fast typing
  const deferredSearch = useDeferredValue(search)
  const { results, openResult } = useSettingsSearch(deferredSearch)
  const isSearching = !!deferredSearch.trim()

  const handleResultPress = useCallback(
    async (result: SettingsSearchResult) => {
      // The menu stays mounted under the next screen, so its focused input would keep the keyboard up
      Keyboard.dismiss()
      setValue('search', '')
      await openResult(result)
    },
    [setValue, openResult]
  )

  const resultRows = useMemo(() => {
    if (!results.length) {
      return (
        <Text fontSize={14} appearance="secondaryText" style={styles.result}>
          {t('No settings found')}
        </Text>
      )
    }

    return results.map((result) => (
      <MemoizedSettingsSearchResultRow
        key={result.id}
        result={result}
        onPress={handleResultPress}
      />
    ))
  }, [results, styles.result, handleResultPress, t])

  return (
    <View style={style}>
      <Search
        control={control}
        placeholder={t('Search settings')}
        height={SETTINGS_SEARCH_INPUT_HEIGHT}
        containerStyle={styles.input}
        testID="settings-search-input"
      />
      {isSearching ? resultRows : children}
    </View>
  )
}

export default memo(SettingsSearch)
