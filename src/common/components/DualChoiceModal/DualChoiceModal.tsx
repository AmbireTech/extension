import React, { FC, ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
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

  // Always shown in a sheet, so it uses the sheet's own padding and header with its X, and the
  // icon is a centered picture under the title, like the other sheets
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
            type="tertiary"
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

export default React.memo(DualChoiceModal)
