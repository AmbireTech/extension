import React, { FC, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'

import CloseIcon from '@common/assets/svg/CloseIcon'
import ChevronDownIcon from '@common/assets/svg/ChevronDownIcon'
import ChevronUpIcon from '@common/assets/svg/ChevronUpIcon'
import IconButton from '@common/components/IconButton'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import { DISABLED_OPACITY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from '../styles'
import { SelectProps } from '../types'
import { Option } from './MenuOption'

type SelectedMenuOptionProps = Pick<
  SelectProps,
  | 'disabled'
  | 'value'
  | 'clearValue'
  | 'placeholder'
  | 'selectStyle'
  | 'withClearButton'
  | 'hoveredSelectStyle'
  | 'selectBorderWrapperStyle'
  | 'size'
  | 'hasRoundIcon'
> & {
  isMenuOpen: boolean
  selectRef: React.RefObject<View>
  toggleMenu: () => void
}

const SelectedMenuOption: FC<SelectedMenuOptionProps> = ({
  disabled,
  isMenuOpen,
  selectRef,
  toggleMenu,
  value,
  clearValue,
  withClearButton,
  placeholder,
  selectStyle,
  hoveredSelectStyle,
  selectBorderWrapperStyle,
  size,
  hasRoundIcon
}) => {
  const { t } = useTranslation()
  const { theme, styles, themeType } = useTheme(getStyles)

  // We cannot use the disabled prop directly on the Pressable component
  // because it doesn't allow us to use Tooltips or other hoverable elements
  // inside of disabled components.
  const onPressWrapped = useCallback(() => {
    if (disabled) return

    toggleMenu()
  }, [disabled, toggleMenu])

  return (
    <Pressable
      style={[
        styles.selectBorderWrapper,
        // @ts-ignore
        disabled && { opacity: DISABLED_OPACITY, cursor: 'default' },
        selectBorderWrapperStyle
      ]}
      onPress={onPressWrapped}
    >
      {({ hovered }: any) => (
        <View
          ref={selectRef}
          style={[
            styles.select,
            size && styles[`${size}Select`],
            // An open full select is outlined like a focused text field
            isMenuOpen && size === 'md' && { borderColor: theme.primaryAccent },
            // A round icon sits as far from the field's round end as from its top, like the
            // recipient's avatar. The chevron stays as far in as a field's text
            (!!value?.icon || hasRoundIcon) && size === 'md' && { paddingLeft: SPACING_TY },
            selectStyle,
            (hovered || isMenuOpen) && hoveredSelectStyle
          ]}
        >
          <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter, spacings.prTy]}>
            {!!value && <Option item={value} />}
            {!value && (
              <Text fontSize={14} appearance="secondaryText">
                {placeholder || t('Select...')}
              </Text>
            )}
          </View>
          {withClearButton ? (
            <IconButton
              size="small"
              onPress={() => !!clearValue && clearValue()}
              accessibilityLabel={t('Clear')}
              icon={<CloseIcon width={8} height={8} color={theme.secondaryText} />}
            />
          ) : (
            <>
              {!!isMenuOpen && <ChevronUpIcon />}
              {!isMenuOpen && <ChevronDownIcon />}
            </>
          )}
        </View>
      )}
    </Pressable>
  )
}

export default SelectedMenuOption
