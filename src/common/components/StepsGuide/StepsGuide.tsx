import { memo, ReactNode, useCallback } from 'react'
import { View } from 'react-native'

import Button, { Props as ButtonProps } from '@common/components/Button'
import HoverablePressable from '@common/components/HoverablePressable'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_MD, SPACING_MI } from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { ViewStyle } from 'react-native'
const DOT_SIZE = 10
const DOT_ACTIVE_WIDTH = 24
/** The other steps' dots are the current one's color, faded, as in the design */
const DOT_INACTIVE_OPACITY = 0.5
/**
 * Around every dot, so that it is easier to hit. Two of them make the gap between the dots, and
 * the row is pulled up by one, so the dots stay where they were before they could be pressed.
 */
const DOT_MARGIN = SPACING_MI
const DOTS_ROW_STYLE = { marginTop: -DOT_MARGIN, marginBottom: SPACING_MD - DOT_MARGIN }

export interface StepsGuideStep {
  id: string
  /** The design's illustration (image or animation) of the step */
  illustration: ReactNode
  content: ReactNode
}

interface Props {
  steps: StepsGuideStep[]
  /**
   * The step is controlled by the parent, so its back button can return to the previous
   * step instead of leaving the flow
   */
  stepIndex: number
  style?: ViewStyle
  /**
   * Fixes the height of the card behind the illustration, so it stays the same on every
   * step no matter how tall the illustration of the step is
   */
  illustrationCardStyle?: ViewStyle
}

interface FooterProps extends Props {
  onStepIndexChange: (stepIndex: number) => void
  /** Label of the button on the last step, which finishes the guide */
  finishText: string
  finishIcon?: React.ReactNode
  onFinish: () => void
  /**
   * The finish button stands out as the primary action by default. A guide that only
   * explains something keeps the look of the Next button instead.
   */
  finishButtonType?: ButtonProps['type']
  /** E.g. a fixed width, as the button spans the whole footer by default */
  buttonStyle?: ViewStyle
  nextButtonTestID?: string
  finishButtonTestID?: string
}

/**
 * A guide of a few steps, each an illustration on a card with its content below it. The
 * parent owns the current step and passes the steps (copy and illustrations) in, so the
 * same guide works in a screen, a sheet or a swipeable carousel.
 */
const StepsGuide = ({ steps, stepIndex, style, illustrationCardStyle }: Props) => {
  const { theme } = useTheme()

  const step = steps[stepIndex]

  if (!step) return null

  return (
    <View style={style}>
      <View
        style={[
          flexbox.center,
          // Enough room for the drop shadow some illustrations have to stay inside the card
          spacings.pvLg,
          spacings.mbLg,
          { backgroundColor: theme.secondaryBackground, borderRadius: BORDER_RADIUS_PRIMARY },
          illustrationCardStyle
        ]}
      >
        {step.illustration}
      </View>
      {step.content}
    </View>
  )
}

interface StepDotProps {
  index: number
  isActive: boolean
  onPress: (stepIndex: number) => void
}

/** A step's pagination dot, which opens that step */
const StepDot = ({ index, isActive, onPress }: StepDotProps) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  const handlePress = useCallback(() => onPress(index), [index, onPress])

  return (
    <HoverablePressable
      onPress={handlePress}
      disabled={isActive}
      accessibilityRole="button"
      accessibilityLabel={t('Go to step {{number}}', { number: index + 1 })}
    >
      <View
        style={{
          width: isActive ? DOT_ACTIVE_WIDTH : DOT_SIZE,
          height: DOT_SIZE,
          margin: DOT_MARGIN,
          borderRadius: DOT_SIZE / 2,
          backgroundColor: theme.tertiaryText,
          opacity: isActive ? 1 : DOT_INACTIVE_OPACITY
        }}
      />
    </HoverablePressable>
  )
}

const MemoizedStepDot = memo(StepDot)

/**
 * The pagination dots and the button that advances the steps. Separate from the steps
 * themselves, so a mobile screen can pin it to the bottom of the screen as a footer.
 */
const StepsGuideFooter = ({
  steps,
  stepIndex,
  onStepIndexChange,
  finishText,
  finishIcon,
  onFinish,
  finishButtonType = 'primary',
  buttonStyle,
  nextButtonTestID,
  finishButtonTestID,
  style
}: FooterProps) => {
  const { t } = useTranslation()

  const isLastStep = stepIndex === steps.length - 1

  const handleNext = useCallback(() => {
    if (isLastStep) return onFinish()

    onStepIndexChange(stepIndex + 1)
  }, [isLastStep, onFinish, onStepIndexChange, stepIndex])

  return (
    <View style={style}>
      <View style={[flexbox.directionRow, flexbox.center, DOTS_ROW_STYLE]}>
        {steps.map(({ id }, index) => (
          <MemoizedStepDot
            key={id}
            index={index}
            isActive={index === stepIndex}
            onPress={onStepIndexChange}
          />
        ))}
      </View>
      <Button
        testID={isLastStep ? finishButtonTestID : nextButtonTestID}
        // `tertiary` is the filled grey button of the design. `secondary` is the same on
        // mobile, but on web it is white, which is invisible on the white panel.
        type={isLastStep ? finishButtonType : 'tertiary'}
        text={isLastStep ? finishText : t('Next')}
        onPress={handleNext}
        hasBottomSpacing={false}
        childrenPosition="left"
        style={buttonStyle}
      >
        {isLastStep ? finishIcon : null}
      </Button>
    </View>
  )
}

const MemoizedStepsGuideFooter = memo(StepsGuideFooter)

export { MemoizedStepsGuideFooter as StepsGuideFooter }

export default memo(StepsGuide)
