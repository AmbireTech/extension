import React, { FC, ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import { useIsInsideBottomSheet } from '@common/components/BottomSheet/BottomSheetContext'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button from '@common/components/Button'
import HeaderButton from '@common/components/HeaderButton'
import Text from '@common/components/Text'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import getStyles, { HERO_ICON_SIZE } from './styles'

export interface Props {
  title?: string | ReactNode
  description: string | ReactNode
  Icon?: React.FC<SvgProps>
  onPrimaryButtonPress: () => void
  onSecondaryButtonPress?: () => void
  onCloseIconPress?: () => void
  primaryButtonText: string
  secondaryButtonText?: string
  primaryButtonTestID?: string
  secondaryButtonTestID?: string
  buttonsContainerStyle?: ViewStyle
  hideHeader?: boolean
  style?: ViewStyle
  primaryButtonDisabled?: boolean
}

const DualChoiceModal: FC<Props> = ({
  title,
  description,
  Icon,
  onSecondaryButtonPress,
  onPrimaryButtonPress,
  onCloseIconPress,
  primaryButtonText,
  secondaryButtonText,
  secondaryButtonTestID,
  primaryButtonTestID,
  buttonsContainerStyle,
  hideHeader,
  style,
  primaryButtonDisabled
}) => {
  const { styles, theme } = useTheme(getStyles)
  const { isCompactLayout } = useCompactLayout()
  const isInSheet = useIsInsideBottomSheet()

  // In a sheet it uses the sheet's own padding and header, whose X replaces the close icon,
  // with the icon as a centered picture under the title, like the other sheets
  if (isInSheet) {
    return (
      <View style={style}>
        {!hideHeader && (
          <SheetHeaderRow style={spacings.mbSm}>
            <Text weight="semiBold" fontSize={18} style={text.center}>
              {title}
            </Text>
          </SheetHeaderRow>
        )}
        {!!Icon && (
          <View style={[styles.hero, { backgroundColor: hexToRgba(theme.primaryAccent, 0.12) }]}>
            <Icon width={HERO_ICON_SIZE} height={HERO_ICON_SIZE} color={theme.primaryAccent} />
          </View>
        )}
        <Text appearance="secondaryText" fontSize={14} style={!!Icon && text.center}>
          {description}
        </Text>
        <View style={[styles.sheetButtonsContainer, buttonsContainerStyle]}>
          {!!secondaryButtonText && !!onSecondaryButtonPress && (
            <Button
              text={secondaryButtonText}
              onPress={onSecondaryButtonPress}
              type="secondary"
              hasBottomSpacing={false}
              style={flexbox.flex1}
              testID={secondaryButtonTestID}
            />
          )}
          <Button
            text={primaryButtonText}
            onPress={onPrimaryButtonPress}
            hasBottomSpacing={false}
            style={flexbox.flex1}
            testID={primaryButtonTestID}
            disabled={primaryButtonDisabled}
          />
        </View>
      </View>
    )
  }

  return (
    <View>
      {!hideHeader && (
        <View style={styles.modalHeader}>
          <Text weight="medium" fontSize={20}>
            {title}
          </Text>
          {!!onCloseIconPress && <HeaderButton type="close" onPress={onCloseIconPress} />}
        </View>
      )}
      <View style={[styles.modalInnerContainer, style]}>
        {!!Icon && (
          <View>
            <Icon style={spacings.mrLg} color={theme.iconPrimary} />
          </View>
        )}
        <Text appearance="secondaryText">{description}</Text>
      </View>
      <View
        style={[
          styles.modalButtonsContainer,
          isCompactLayout && styles.modalButtonsContainerCompact,
          buttonsContainerStyle
        ]}
      >
        {!!secondaryButtonText && !!onSecondaryButtonPress && (
          <Button
            text={secondaryButtonText}
            onPress={onSecondaryButtonPress}
            type="secondary"
            hasBottomSpacing={false}
            size="large"
            style={[styles.button, isCompactLayout ? styles.buttonCompact : spacings.mr]}
            testID={secondaryButtonTestID}
          />
        )}
        <Button
          text={primaryButtonText}
          onPress={onPrimaryButtonPress}
          hasBottomSpacing={false}
          size="large"
          style={[styles.button, isCompactLayout && styles.buttonCompact]}
          testID={primaryButtonTestID}
          disabled={primaryButtonDisabled}
        />
      </View>
    </View>
  )
}

export default React.memo(DualChoiceModal)
