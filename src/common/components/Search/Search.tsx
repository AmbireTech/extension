import React from 'react'
import { Control, Controller } from 'react-hook-form'
import { View, ViewStyle } from 'react-native'

import CloseIcon from '@common/assets/svg/CloseIcon'
import SearchIcon from '@common/assets/svg/SearchIcon'
import IconButton, { ICON_BUTTON_SIZES } from '@common/components/IconButton'
import Input, { InputProps } from '@common/components/Input'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'

interface Props extends InputProps {
  placeholder?: string
  style?: ViewStyle
  containerStyle?: ViewStyle
  inputWrapperStyle?: ViewStyle
  control: Control<{ search: string }, any>
  height?: number
  hasLeftIcon?: boolean
  withClearButton?: boolean
  onSearchCleared?: () => void
}

const CLEAR_BUTTON_SLOT = { width: ICON_BUTTON_SIZES.small, height: ICON_BUTTON_SIZES.small }

const Search = ({
  placeholder = 'Search...',
  style,
  control,
  containerStyle = {},
  inputWrapperStyle = {},
  height = 40,
  hasLeftIcon = true,
  onSearchCleared,
  withClearButton = true,
  leftIcon,
  ...rest
}: Props) => {
  const { theme } = useTheme()
  const { t } = useTranslation()

  return (
    <Controller
      control={control}
      name="search"
      render={({ field: { onChange, onBlur, value } }) => (
        <Input
          containerStyle={[spacings.mb0 as ViewStyle, containerStyle]}
          leftIcon={hasLeftIcon ? () => <SearchIcon color={theme.secondaryText} /> : leftIcon}
          placeholder={placeholder}
          style={style}
          leftIconStyle={spacings.plSm}
          inputStyle={{
            ...spacings.plTy,
            height: '100%'
          }}
          inputWrapperStyle={[
            {
              height,
              borderRadius: getPillRadius(height),
              backgroundColor: theme.tertiaryBackground
            },
            inputWrapperStyle
          ]}
          placeholderTextColor={theme.secondaryText}
          onBlur={onBlur}
          onChangeText={onChange}
          nativeInputStyle={{ fontSize: height >= 36 ? 16 : 14 }}
          value={value}
          childrenBeforeButtons={
            withClearButton && (
              // Holds its place while empty, so the text doesn't move when the X appears
              // Concentric with the bar's round end: as far from its edge as from its top
              <View
                style={[CLEAR_BUTTON_SLOT, { marginRight: (height - ICON_BUTTON_SIZES.small) / 2 }]}
              >
                {!!value && (
                  <IconButton
                    size="small"
                    surface="filled"
                    onPress={() => {
                      onChange('')
                      if (onSearchCleared) onSearchCleared()
                    }}
                    accessibilityLabel={t('Clear search')}
                    icon={<CloseIcon width={8} height={8} color={theme.secondaryText} />}
                  />
                )}
              </View>
            )
          }
          testID="search-input"
          {...rest}
        />
      )}
    />
  )
}

export default React.memo(Search)
