import React, { ReactNode, useMemo, useState } from 'react'
import { View, ViewStyle } from 'react-native'

import ChevronDownIcon from '@common/assets/svg/ChevronDownIcon'
import ChevronUpIcon from '@common/assets/svg/ChevronUpIcon'
import { useIsInsideBottomSheet } from '@common/components/BottomSheet/BottomSheetContext'
import { isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

type ContentRenderProps = {
  isExpanded: boolean
}

type Props = {
  content: ReactNode | ((props: ContentRenderProps) => ReactNode)
  expandedContent?: ReactNode
  style?: ViewStyle
  enableToggleExpand?: boolean
  isInitiallyExpanded?: boolean
  hasArrow?: boolean
  arrowPosition?: 'left' | 'right'
  children?: ReactNode | ReactNode[]
  contentStyle?: ViewStyle
  mobileHeaderContent?: ReactNode
  mobileHeaderTitle?: ReactNode
  mobileHeaderStyle?: ViewStyle
  hideMobileContent?: boolean
  overlayMobileHeaderControls?: boolean
  testID?: string
}

const ExpandableCard = ({
  style,
  enableToggleExpand = true,
  isInitiallyExpanded = false,
  hasArrow = true,
  arrowPosition = 'left',
  content,
  expandedContent,
  children,
  contentStyle,
  mobileHeaderContent,
  mobileHeaderTitle,
  mobileHeaderStyle,
  hideMobileContent = false,
  overlayMobileHeaderControls = false,
  testID
}: Props) => {
  const { styles, theme } = useTheme(getStyles)
  const isInsideBottomSheet = useIsInsideBottomSheet()
  const [isExpanded, setIsExpanded] = useState(!!isInitiallyExpanded)
  const { isCompactLayout: withMobileLayout } = useCompactLayout()
  const hasMobileHeader = withMobileLayout && (!!mobileHeaderContent || !!mobileHeaderTitle)

  const Element = enableToggleExpand ? AnimatedPressable : View
  const renderedContent = typeof content === 'function' ? content({ isExpanded }) : content

  const icon = useMemo(
    () => (
      <View
        style={{
          opacity: enableToggleExpand ? 1 : 0.5,
          width: 28,
          height: 24,
          // Stays centered against the always visible content even when the row
          // aligns its other children to the start
          alignSelf: 'center',
          ...flexbox.center
        }}
      >
        {isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
      </View>
    ),
    [enableToggleExpand, isExpanded]
  )

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        // White on the page, grey in a sheet, which is white itself
        isInsideBottomSheet && { backgroundColor: theme.secondaryBackground },
        withMobileLayout && isExpanded && { flexGrow: 1 },
        style
      ]}
    >
      <Element onPress={() => !!enableToggleExpand && setIsExpanded((prevState) => !prevState)}>
        {hasMobileHeader && (
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              flexbox.justifySpaceBetween,
              spacings.ph,
              spacings.ptTy,
              mobileHeaderStyle
            ]}
          >
            {!!hasArrow && arrowPosition === 'left' && icon}
            <View
              style={[
                flexbox.flex1,
                spacings.mlTy,
                // Reserve room for the overlaid controls so the title never runs under them
                overlayMobileHeaderControls && !!mobileHeaderContent
                  ? { paddingRight: 28 + SPACING_TY }
                  : {}
              ]}
            >
              {mobileHeaderTitle}
            </View>
            {!overlayMobileHeaderControls && mobileHeaderContent}
            {!!hasArrow && arrowPosition === 'right' && icon}
            {overlayMobileHeaderControls && !!mobileHeaderContent && (
              <View style={{ position: 'absolute', top: SPACING_TY, right: SPACING_SM }}>
                {mobileHeaderContent}
              </View>
            )}
          </View>
        )}
        {(!withMobileLayout || !hideMobileContent) && (
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              spacings.ph,
              withMobileLayout ? spacings.pvSm : isWeb && spacings.pvSm,
              contentStyle
            ]}
          >
            {!hasMobileHeader && !!hasArrow && arrowPosition === 'left' && icon}
            <View
              style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1, { minWidth: 0 }]}
            >
              {!!renderedContent && renderedContent}
            </View>
            {!hasMobileHeader && !!hasArrow && arrowPosition === 'right' && icon}
          </View>
        )}
        {children}
      </Element>
      {!!isExpanded && !!expandedContent && expandedContent}
    </View>
  )
}

export default React.memo(ExpandableCard)
