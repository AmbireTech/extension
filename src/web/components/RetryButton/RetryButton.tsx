import React, { FC, useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Animated } from 'react-native'

import RetryIcon from '@common/assets/svg/RetryIcon'
import Text, { TextType } from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_MI, SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { getPillRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

// 12 on web keeps the label inside the 20 tall pill
const RETRY_TEXT_TYPE: TextType = isMobile ? 'label' : 'caption'

type Props = {
  onPress: () => void
  label?: string
  disabled?: boolean
  isLarge?: boolean
}

const RetryButton: FC<Props> = ({ onPress, label, disabled, isLarge }) => {
  const { theme } = useTheme()
  const { t } = useTranslation()
  const buttonLabel = label ?? t('Retry')
  const rotateAnim = useRef(new Animated.Value(0)).current
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: theme.accentTint,
      to: hexToRgba(theme.primaryAccent, 0.16)
    }
  })

  const handleHoverIn = useCallback(() => {
    Animated.timing(rotateAnim, {
      toValue: 1,
      duration: 250,
      useNativeDriver: true
    }).start()
  }, [rotateAnim])

  const handleHoverOut = useCallback(() => {
    Animated.timing(rotateAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true
    }).start()
  }, [rotateAnim])

  const rotateInterpolate = useMemo(
    () =>
      rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '-360deg']
      }),
    [rotateAnim]
  )

  const mergedBindAnim = useMemo(
    () => ({
      ...bindAnim,
      onHoverIn: (event: any) => {
        bindAnim.onHoverIn?.(event)
        handleHoverIn()
      },
      onHoverOut: (event: any) => {
        bindAnim.onHoverOut?.(event)
        handleHoverOut()
      }
    }),
    [bindAnim, handleHoverIn, handleHoverOut]
  )

  const buttonStyle = useMemo(() => {
    const webHeight = isLarge ? 28 : 20

    return {
      // A pill at its usual height, the 34 minimum on mobile
      borderRadius: getPillRadius(isMobile ? 34 : webHeight),
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...animStyle,
      paddingLeft: isMobile ? SPACING_SM : 6,
      paddingRight: isMobile ? SPACING_TY : 2,
      // On mobile the label scales with the OS font size setting, so the height
      // follows the content instead of clipping it
      ...(isMobile ? { minHeight: 34, paddingVertical: SPACING_MI } : { height: webHeight }),
      ...(disabled && { opacity: 0.5 })
    }
  }, [animStyle, disabled, isLarge])

  return (
    <AnimatedPressable
      style={buttonStyle}
      onPress={onPress}
      disabled={disabled}
      {...mergedBindAnim}
    >
      <Text
        type={RETRY_TEXT_TYPE}
        weight="medium"
        color={theme.primaryAccent}
        style={spacings.mrMi}
      >
        {buttonLabel}
      </Text>
      <Animated.View style={{ transform: [{ rotateZ: rotateInterpolate }] }}>
        <RetryIcon
          color={theme.primaryAccent}
          width={isMobile ? 18 : 16}
          height={isMobile ? 19 : 17}
        />
      </Animated.View>
    </AnimatedPressable>
  )
}

export default React.memo(RetryButton)
