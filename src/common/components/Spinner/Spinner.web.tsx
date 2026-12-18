import React, { useMemo } from 'react'

import LottieView from '@common/components/LottieView'

import BlackSpinnerAnimation from './spinner-black-animation.json'
import DangerSpinnerAnimation from './spinner-danger-animation.json'
import InfoSpinnerAnimation from './spinner-info-animation.json'
import WhiteSpinnerAnimation from './spinner-white-animation.json'
import RingSpinner from './RingSpinner'

const Spinner = ({
  style,
  variant = 'gradient'
}: {
  style?: any
  variant?: 'gradient' | 'white' | 'info' | 'black' | 'danger'
}) => {
  const animation = useMemo(() => {
    if (variant === 'danger') return DangerSpinnerAnimation
    if (variant === 'white') return WhiteSpinnerAnimation
    if (variant === 'black') return BlackSpinnerAnimation
    if (variant === 'info') return InfoSpinnerAnimation

    return null
  }, [variant])

  if (!animation) return <RingSpinner style={style} />

  return (
    <LottieView
      animationData={animation}
      style={{ width: 40, height: 40, ...style }}
      autoPlay
      loop
    />
  )
}

export default React.memo(Spinner)
