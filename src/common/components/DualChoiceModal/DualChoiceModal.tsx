import React, { FC, ReactNode } from 'react'
import { View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button from '@common/components/Button'
import SheetHeroIcon from '@common/components/SheetHeroIcon'
import Text, { isViewElement } from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import getStyles from './styles'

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
  const { styles } = useTheme(getStyles)

  // Always shown in a sheet, so it uses the sheet's own padding and header with its X, and the
  // icon is a centered picture under the title, like the other sheets
  return (
    <View style={style}>
      {!hideHeader && (
        <SheetHeaderRow style={spacings.mbSm}>
          <Text type="title" style={text.center}>
            {title}
          </Text>
        </SheetHeaderRow>
      )}
      {!!Icon && <SheetHeroIcon Icon={Icon} />}
      {isViewElement(description) ? (
        description
      ) : (
        <Text appearance="secondaryText" style={!!Icon && text.center}>
          {description}
        </Text>
      )}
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

export default React.memo(DualChoiceModal)
