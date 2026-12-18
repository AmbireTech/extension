import React, { ReactNode } from 'react'
import { TextStyle, View, ViewProps, ViewStyle } from 'react-native'

import HeaderButton, { HEADER_BUTTON_SIZE } from '@common/components/HeaderButton'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import spacings, { CARD_PADDING, SPACING_TY, TAB_CARD_MARGIN } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import getStyles from './styles'

export interface PanelProps extends ViewProps {
  type?: 'default' | 'onboarding'
  title?: string | ReactNode
  withBackButton?: boolean
  onBackButtonPress?: () => void
  step?: number
  totalSteps?: number
  panelWidth?: number
  panelRef?: React.MutableRefObject<any>
  innerStyle?: ViewStyle
  /** Overrides the spacing below the title of an onboarding panel */
  titleContainerStyle?: ViewStyle
}

/** A card's padding on mobile, and the extension tab card's content margin elsewhere */
const PANEL_PADDING_STYLE = { padding: isMobile ? CARD_PADDING : TAB_CARD_MARGIN }

const PanelBackButton = ({
  onPress,
  style,
  testID = 'panel-back-btn'
}: {
  onPress: () => void
  style?: ViewStyle
  testID?: string
}) => {
  return (
    <View style={style}>
      <HeaderButton type="back" onPress={onPress} testID={testID} />
    </View>
  )
}

const PanelTitle = ({
  title,
  size,
  style
}: {
  title: string | ReactNode
  size?: number
  style?: TextStyle
}) => {
  return (
    <Text
      fontSize={size || 20}
      weight="medium"
      numberOfLines={1}
      style={[text.center, flexbox.flex1, style]}
    >
      {title}
    </Text>
  )
}

const Panel: React.FC<PanelProps> = ({
  type = 'default',
  title,
  children,
  style,
  withBackButton,
  onBackButtonPress = () => {},
  step = 0,
  totalSteps = 2,
  panelWidth = 400,
  panelRef,
  innerStyle,
  titleContainerStyle,
  ...rest
}) => {
  const { styles, theme } = useTheme(getStyles)
  const { maxWidthSize, minHeightSize } = useWindowSize()

  const renderProgress = () => (
    <View style={[flexbox.directionRow, { position: 'absolute', top: 0, width: '100%' }]}>
      {[...Array(totalSteps)].map((_, index) => (
        <View
          key={`step-${index.toString()}`}
          style={[
            styles.progress,
            index > 0 ? spacings.mlMi : undefined,
            {
              backgroundColor: index < step ? theme.successDecorative : theme.tertiaryBackground
            }
          ]}
        />
      ))}
    </View>
  )

  if (type === 'onboarding') {
    return (
      <View
        ref={panelRef}
        style={[
          styles.onboardingContainer,
          {
            width: '100%',
            minHeight: minHeightSize(620) ? 520 : 560,
            maxWidth: panelWidth,
            alignSelf: 'center',
            maxHeight: minHeightSize('l') ? '95%' : '92%'
          },
          style
        ]}
      >
        {step > 0 && renderProgress()}
        <View
          style={[
            styles.innerContainer,
            PANEL_PADDING_STYLE,
            {
              width: '100%',
              maxWidth: panelWidth,
              alignSelf: 'center'
            },
            innerStyle
          ]}
          {...rest}
        >
          {(!!title || !!withBackButton) && (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                spacings.mb,
                { columnGap: SPACING_TY },
                titleContainerStyle
              ]}
            >
              {!!withBackButton && <PanelBackButton onPress={onBackButtonPress} />}
              {!!title && <PanelTitle title={title} />}
              {!!withBackButton && <View style={{ width: HEADER_BUTTON_SIZE }} />}
            </View>
          )}
          {children}
        </View>
      </View>
    )
  }

  return (
    <View ref={panelRef} style={[styles.container, PANEL_PADDING_STYLE, style]} {...rest}>
      {!!title && (
        <Text
          fontSize={maxWidthSize('xl') ? 20 : 18}
          weight="medium"
          appearance="primaryText"
          style={spacings.mb}
          numberOfLines={1}
        >
          {title}
        </Text>
      )}
      {children}
    </View>
  )
}

export { PanelBackButton, PanelTitle }

export default React.memo(Panel)
