import React, { FC } from 'react'
import { TextStyle, View, ViewStyle } from 'react-native'

import ErrorIcon from '@common/assets/svg/ErrorIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import { useIsInsideBottomSheet } from '@common/components/BottomSheet/BottomSheetContext'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import Button, { Props as ButtonProps } from '@common/components/Button'
import { Props as DualChoiceModalProps } from '@common/components/DualChoiceModal/DualChoiceModal'
import CommonText, { Props } from '@common/components/Text'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import GlassView from '../GlassView'
import getStyles from './styles'

type Type = 'error' | 'warning' | 'info'

const DEFAULT_TYPE = 'warning'
const TITLE_STYLE: ViewStyle = { backgroundColor: 'transparent' }
const NATIVE_SHEET_TITLE_STYLE: ViewStyle = { ...TITLE_STYLE, ...spacings.mb0 }

const Wrapper: FC<{ children: React.ReactNode | React.ReactNode[] }> = ({ children }) => {
  const { styles } = useTheme(getStyles)

  return <View style={styles.container}>{children}</View>
}

const TitleAndIcon = ({
  title,
  style,
  type = DEFAULT_TYPE
}: {
  title: string
  type?: Type
  style?: ViewStyle
}) => {
  const { styles, theme } = useTheme(getStyles)
  const Icon = type === 'error' ? ErrorIcon : WarningIcon

  return (
    <View style={[styles.titleAndIcon, style]}>
      <View style={spacings.mrTy}>
        <Icon width={24} height={24} color={theme[`${type}Text`]} />
      </View>
      <CommonText appearance={`${type}Text`} weight="semiBold">
        {title}
      </CommonText>
    </View>
  )
}

const Text = ({ text, type, ...rest }: { text: string; type?: Type } & Omit<Props, 'type'>) => {
  const { theme } = useTheme()

  return (
    <CommonText
      fontSize={16}
      color={theme[`${type || 'secondary'}Text`]}
      style={spacings.mb3Xl}
      {...rest}
    >
      {text}
    </CommonText>
  )
}

const ContentWrapper = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => {
  const { styles } = useTheme(getStyles)

  return <View style={[styles.content, style]}>{children}</View>
}

const ButtonWrapper = ({
  children,
  reverse = false
}: {
  children: React.ReactNode
  reverse: boolean
}) => {
  const { styles } = useTheme(getStyles)
  const { isCompactLayout } = useCompactLayout()

  // Mobile and narrow web show the buttons on one full-width row, each one growing from the
  // width of its label, so a longer primary label still fits next to Cancel
  if (isCompactLayout) {
    return (
      <View
        style={[
          reverse ? flexbox.directionRowReverse : flexbox.directionRow,
          spacings.ptSm,
          { gap: SPACING_TY }
        ]}
      >
        {children}
      </View>
    )
  }

  return (
    <View style={[flexbox.directionRow, flexbox.justifyCenter]}>
      {/* Concentric with the 40 tall buttons, 12 in from its edges */}
      <GlassView borderRadius={getPillRadius(40) + SPACING_SM}>
        <View style={[styles.buttons, reverse && flexbox.directionRowReverse]}>{children}</View>
      </GlassView>
    </View>
  )
}

const DualChoiceWarningModal = ({
  title,
  description,
  onSecondaryButtonPress,
  onPrimaryButtonPress,
  primaryButtonText,
  children,
  secondaryButtonText,
  primaryButtonProps,
  secondaryButtonProps,
  contentStyle,
  descriptionStyle,
  type = DEFAULT_TYPE
}: Omit<DualChoiceModalProps, 'description' | 'primaryButtonTestID' | 'secondaryButtonTestID'> & {
  title: string
  description?: string
  children?: React.ReactNode | React.ReactNode[]
  primaryButtonProps?: ButtonProps
  secondaryButtonProps?: ButtonProps
  contentStyle?: ViewStyle
  descriptionStyle?: TextStyle
  type?: Type
}) => {
  const { theme } = useTheme()
  const { isCompactLayout, isNarrowWebLayout } = useCompactLayout()
  const isInSheet = useIsInsideBottomSheet()

  return (
    <Wrapper>
      <ContentWrapper style={contentStyle}>
        {/* In a sheet the header row adds the X and spaces the title itself */}
        <SheetHeaderRow>
          <TitleAndIcon
            type={type}
            title={title}
            style={isInSheet ? NATIVE_SHEET_TITLE_STYLE : TITLE_STYLE}
          />
        </SheetHeaderRow>
        {!!description && (
          <Text
            testID="dual-choice-modal-title-text"
            text={description}
            type={type}
            style={descriptionStyle}
          />
        )}
        {children}
      </ContentWrapper>
      <ButtonWrapper reverse={true}>
        <Button
          testID="dual-choice-modal-primary-button"
          text={primaryButtonText}
          onPress={onPrimaryButtonPress}
          type={type === 'error' ? 'dangerFilled' : type}
          hasBottomSpacing={false}
          size={isCompactLayout ? 'regular' : 'smaller'}
          style={isCompactLayout ? { flexGrow: 1 } : undefined}
          {...primaryButtonProps}
        />
        {secondaryButtonText && onSecondaryButtonPress && (
          <Button
            text={secondaryButtonText}
            onPress={onSecondaryButtonPress}
            // On web secondary is primaryBackground, which vanishes on the sheet - tertiary is the
            // mobile secondary fill
            type={isNarrowWebLayout ? 'tertiary' : 'secondary'}
            hasBottomSpacing={false}
            accentColor={theme.secondaryText}
            size={isCompactLayout ? 'regular' : 'smaller'}
            {...secondaryButtonProps}
            style={[
              isCompactLayout ? { flexGrow: 1 } : spacings.mrLg,
              secondaryButtonProps?.style as ViewStyle | undefined
            ]}
          />
        )}
      </ButtonWrapper>
    </Wrapper>
  )
}

DualChoiceWarningModal.Wrapper = Wrapper
DualChoiceWarningModal.TitleAndIcon = TitleAndIcon
DualChoiceWarningModal.Text = Text
DualChoiceWarningModal.ContentWrapper = ContentWrapper
DualChoiceWarningModal.ButtonWrapper = ButtonWrapper

export default DualChoiceWarningModal
