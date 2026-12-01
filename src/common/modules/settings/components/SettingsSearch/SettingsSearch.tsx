import React, { FC, memo, useCallback, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { Keyboard, ScrollView, View } from 'react-native'

import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useSettingsSearch, {
  SettingsSearchResult
} from '@common/modules/settings/hooks/useSettingsSearch'
import spacings from '@common/styles/spacings'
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
    values: { from: theme.secondaryBackground, to: theme.tertiaryBackground }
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
 * A settings search input with a dropdown of the matching pages and rows over the `children`.
 * The app has no dropdown `Select` mode, so the dropdown is drawn here.
 */
const SettingsSearch: FC<SettingsSearchProps> = ({ children, style }) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)
  const { control, watch, setValue } = useForm({ defaultValues: { search: '' } })
  const search = watch('search')
  const { results, openResult } = useSettingsSearch(search)
  const isDropdownOpen = !!search.trim()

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
    <View style={[styles.container, style]}>
      <Search
        control={control}
        placeholder={t('Search settings')}
        height={SETTINGS_SEARCH_INPUT_HEIGHT}
        containerStyle={styles.input}
        testID="settings-search-input"
      />
      {children}
      {isDropdownOpen && (
        <View style={styles.dropdown}>
          <View style={styles.dropdownClip}>
            <ScrollView
              style={styles.dropdownScroll}
              contentContainerStyle={spacings.pvMi}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {resultRows}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  )
}

export default memo(SettingsSearch)
