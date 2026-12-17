import React, { ReactNode, useMemo } from 'react'
import { ColorValue, DimensionValue, View, ViewStyle } from 'react-native'

import ScrollableWrapper, { WrapperProps } from '@common/components/ScrollableWrapper'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import { breakpointsByWindowWidth } from '@common/hooks/useWindowSize/breakpoints'
import { WindowSizes } from '@common/hooks/useWindowSize/types'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import spacings, { SCREEN_MARGIN, SPACING_3XL, TAB_CARD_MARGIN } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { getUiType } from '@common/utils/uiType'
import { TAB_CONTENT_WIDTH, TAB_WIDE_CONTENT_WIDTH } from '@web/constants/spacings'

import getStyles from './styles'

type Width = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full'

const { isTab } = getUiType()

export const tabLayoutWidths = {
  xs: 420,
  sm: breakpointsByWindowWidth.s,
  md: 830,
  lg: TAB_CONTENT_WIDTH,
  xl: TAB_WIDE_CONTENT_WIDTH,
  full: '100%'
}

type TabLayoutContainerProps = {
  backgroundColor?: ColorValue
  header?: ReactNode
  footer?: ReactNode
  footerStyle?: ViewStyle
  hideFooterInPopup?: boolean
  width?: Width
  children: ReactNode | ReactNode[]
  renderDirectChildren?: () => ReactNode
  style?: ViewStyle
  withHorizontalPadding?: boolean
}

// The popup, side panel and request window are phone-sized, so they share the phone's edge
const SCREEN_MARGIN_STYLE = { paddingHorizontal: SCREEN_MARGIN }

export const getTabLayoutPadding = (maxWidthSize: (size: WindowSizes) => boolean) => {
  // The request window is as narrow as the popup and the side panel, so it gets their
  // padding instead of the tab one
  if (isTab) {
    return {
      paddingHorizontal: maxWidthSize('xl') ? SPACING_3XL : TAB_CARD_MARGIN
    }
  }

  return SCREEN_MARGIN_STYLE
}

export const TabLayoutContainer = ({
  backgroundColor,
  header,
  footer,
  footerStyle,
  hideFooterInPopup = false,
  width = 'xl',
  children,
  renderDirectChildren,
  style,
  withHorizontalPadding = true
}: TabLayoutContainerProps) => {
  const { theme, styles } = useTheme(getStyles)
  const { maxWidthSize } = useWindowSize()
  const isFooterHiddenInPopup = hideFooterInPopup && !isTab

  const paddingHorizontalStyle = useMemo(() => getTabLayoutPadding(maxWidthSize), [maxWidthSize])

  return (
    <View style={[flexbox.flex1, { backgroundColor: backgroundColor || theme.primaryBackground }]}>
      {!!header && header}
      <View style={[flexbox.flex1, withHorizontalPadding && paddingHorizontalStyle]}>
        <View
          style={[
            flexbox.directionRow,
            flexbox.flex1,
            width !== 'full' ? flexbox.alignSelfCenter : {},
            {
              backgroundColor: backgroundColor || theme.primaryBackground,
              maxWidth: tabLayoutWidths[width] as DimensionValue, // minor type mismatch
              width: '100%'
            },
            style
          ]}
        >
          {children}
        </View>
      </View>
      {!!footer && !isFooterHiddenInPopup && (
        <View style={[styles.footerContainer, paddingHorizontalStyle]}>
          <View
            style={[
              styles.footer,
              {
                // Must be TAB_WIDE_CONTENT_WIDTH for every width except 'full'
                maxWidth: width === 'full' ? '100%' : TAB_WIDE_CONTENT_WIDTH
              },
              footerStyle
            ]}
          >
            {footer}
          </View>
        </View>
      )}
      {renderDirectChildren && renderDirectChildren()}
    </View>
  )
}

interface TabLayoutWrapperMainContentProps extends WrapperProps {
  children: ReactNode
  withScroll?: boolean
  wrapperRef?: any
  /**
   * Lays the content out like the onboarding steps, for a screen that looks like one without
   * being a step of the flow. Defaults to whether the route is an onboarding step.
   */
  isOnboardingLayout?: boolean
}

export const TabLayoutWrapperMainContent: React.FC<TabLayoutWrapperMainContentProps> = ({
  children,
  wrapperRef,
  contentContainerStyle = {},
  withScroll = true,
  isOnboardingLayout: isOnboardingLayoutProp,
  ...rest
}: TabLayoutWrapperMainContentProps) => {
  const { styles } = useTheme(getStyles)
  const { isOnboardingRoute } = useOnboardingNavigation()
  const { minHeightSize } = useWindowSize()
  const isOnboardingLayout = isOnboardingLayoutProp ?? isOnboardingRoute

  if (withScroll && !isOnboardingLayout) {
    return (
      <ScrollableWrapper
        contentContainerStyle={[
          styles.contentContainer,
          isTab && minHeightSize('m') && spacings.mt0,
          contentContainerStyle
        ]}
        showsVerticalScrollIndicator={false}
        wrapperRef={wrapperRef}
        {...rest}
      >
        {children}
      </ScrollableWrapper>
    )
  }

  return (
    <View
      ref={wrapperRef}
      style={[
        styles.contentContainer,
        isOnboardingLayout && (minHeightSize('xl') ? spacings.pv : spacings.pt2Xl),
        isTab && minHeightSize('m') && spacings.mt0,
        contentContainerStyle
      ]}
    >
      {children}
    </View>
  )
}
