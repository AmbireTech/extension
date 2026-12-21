import { LinearGradient } from 'expo-linear-gradient'
import React, { useCallback, useRef, useState } from 'react'
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleProp,
  View,
  ViewStyle
} from 'react-native'

import ChevronDownIcon from '@common/assets/svg/ChevronDownIcon'
import HoverablePressable from '@common/components/HoverablePressable'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import common, { getPillRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** How much hidden content (px) it takes to show the hint, so a rounding gap doesn't */
const HIDDEN_CONTENT_THRESHOLD = 8
/** How much of the visible height one press of the hint scrolls */
const SCROLL_STEP_RATIO = 0.8
const FADE_HEIGHT = 72

const HINT_CONTAINER_STYLE: ViewStyle = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  height: FADE_HEIGHT,
  justifyContent: 'flex-end',
  alignItems: 'center'
}

type ScrollMetrics = { visibleHeight: number; contentHeight: number; offset: number }

type Props = {
  children: React.ReactNode
  /** The background the content fades into, which must match what's behind the scroll area */
  backgroundColor: string
  /** The text of the button that scrolls further, e.g. "More settings" */
  hintText: string
  /** The style of the scroll area, which fills its parent by default */
  style?: StyleProp<ViewStyle>
  /** The test ID of the button that scrolls further */
  hintTestID?: string
  /**
   * How far above the bottom of the scroll area the button sits. A negative value lets it hang
   * below the scroll area, into the space under it
   */
  hintBottom?: number
}

/**
 * A scroll area that shows when more content is hidden below it: the content fades out at the
 * bottom and a button scrolls further. Needed on web, where the app hides the scrollbars.
 */
const ScrollableWithMoreHint = ({
  children,
  backgroundColor,
  hintText,
  style = flexbox.flex1,
  hintTestID,
  hintBottom = SPACING_TY
}: Props) => {
  const { theme } = useTheme()
  const scrollRef = useRef<ScrollView | null>(null)
  const [metrics, setMetrics] = useState<ScrollMetrics>({
    visibleHeight: 0,
    contentHeight: 0,
    offset: 0
  })
  const hiddenContentHeight = metrics.contentHeight - metrics.visibleHeight - metrics.offset
  const hasMoreBelow = metrics.visibleHeight > 0 && hiddenContentHeight > HIDDEN_CONTENT_THRESHOLD

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const visibleHeight = event.nativeEvent.layout.height
    setMetrics((prev) => ({ ...prev, visibleHeight }))
  }, [])

  const handleContentSizeChange = useCallback((_width: number, contentHeight: number) => {
    setMetrics((prev) => ({ ...prev, contentHeight }))
  }, [])

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = event.nativeEvent.contentOffset.y
    setMetrics((prev) => (prev.offset === offset ? prev : { ...prev, offset }))
  }, [])

  const scrollDown = useCallback(() => {
    playHaptic('tap')
    scrollRef.current?.scrollTo({
      y: metrics.offset + metrics.visibleHeight * SCROLL_STEP_RATIO,
      animated: true
    })
  }, [metrics.offset, metrics.visibleHeight])

  return (
    <View style={style}>
      <ScrollableWrapper
        wrapperRef={scrollRef}
        contentContainerStyle={{ flexGrow: 1 }}
        onLayout={handleLayout}
        onContentSizeChange={handleContentSizeChange}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {children}
      </ScrollableWrapper>
      {hasMoreBelow && (
        <View style={HINT_CONTAINER_STYLE} pointerEvents="box-none">
          <LinearGradient
            colors={[hexToRgba(backgroundColor, 0), backgroundColor]}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
            pointerEvents="none"
          />
          <HoverablePressable
            onPress={scrollDown}
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              spacings.phSm,
              spacings.pvTy,
              { marginBottom: hintBottom },
              // A pill: 12px text (about 16 tall) + 2 × 8 padding
              { borderRadius: getPillRadius(16 + SPACING_TY * 2) },
              common.shadowSecondary,
              { backgroundColor: theme.primaryBackground }
            ]}
            testID={hintTestID}
          >
            <Text fontSize={12} weight="medium" style={spacings.mrTy}>
              {hintText}
            </Text>
            <ChevronDownIcon color={theme.primaryText} />
          </HoverablePressable>
        </View>
      )}
    </View>
  )
}

export default React.memo(ScrollableWithMoreHint)
