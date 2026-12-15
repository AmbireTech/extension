import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  hasError?: boolean
}

const GasTankIcon: React.FC<Props> = ({
  width = 24,
  height = 24,
  color,
  hasError = false,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      {hasError ? (
        <>
          <Path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M13.0002 2C14.657 2 16.0002 3.34315 16.0002 5V14.583H18.3351C19.0253 14.5828 19.5851 14.0232 19.5851 13.333V10.667H19.0548C18.3485 10.667 17.7756 10.0941 17.7755 9.3877V8.15723C17.7755 7.71028 17.9443 7.27989 18.2482 6.95215L18.8869 6.2627L16.8761 4.57422C16.5592 4.30781 16.5181 3.83466 16.7843 3.51758C17.0507 3.20052 17.5238 3.15956 17.841 3.42578L20.1037 5.32617C20.7256 5.84861 21.085 6.6194 21.0851 7.43164V13.333C21.0851 14.8517 19.8537 16.0828 18.3351 16.083H16.0002V19L16.1027 19.0049C16.6068 19.0562 17.0002 19.4823 17.0002 20V21C17.0002 21.5523 16.5524 22 16.0002 22H4.00015C3.44787 22 3.00015 21.5523 3.00015 21V20C3.00015 19.4477 3.44787 19 4.00015 19V5C4.00015 3.34315 5.3433 2 7.00015 2H13.0002ZM7.00015 4C6.44787 4 6.00015 4.44772 6.00015 5V9C6.00015 9.55228 6.44787 10 7.00015 10H13.0002C13.5524 10 14.0002 9.55228 14.0002 9V5C14.0002 4.44772 13.5524 4 13.0002 4H7.00015Z"
            fill={color || theme.iconPrimary}
          />
          <Circle cx="18" cy="16" r="6" fill={theme.error200} />
          <Circle
            strokeWidth={GLYPH_STROKE_WIDTH}
            strokeLinejoin="round"
            cx="3.6"
            cy="3.6"
            r="3.6"
            transform="matrix(-1 0 0 1 21.6 12.4)"
            stroke={color || theme.iconPrimary}
            strokeLinecap="round"
          />
          <Path
            strokeWidth={GLYPH_STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.6 18.4L20.6912 13.3089"
            stroke={color || theme.iconPrimary}
          />
        </>
      ) : (
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M13.0002 2C14.657 2 16.0002 3.34315 16.0002 5V14.583H18.3351C19.0253 14.5828 19.5851 14.0232 19.5851 13.333V10.667H19.0548C18.3485 10.667 17.7756 10.0941 17.7755 9.3877V8.15723C17.7755 7.71028 17.9443 7.27989 18.2482 6.95215L18.8869 6.2627L16.8761 4.57422C16.5592 4.30781 16.5181 3.83466 16.7843 3.51758C17.0507 3.20052 17.5238 3.15956 17.841 3.42578L20.1037 5.32617C20.7256 5.84861 21.085 6.6194 21.0851 7.43164V13.333C21.0851 14.8517 19.8537 16.0828 18.3351 16.083H16.0002V19L16.1027 19.0049C16.6068 19.0562 17.0002 19.4823 17.0002 20V21C17.0002 21.5523 16.5524 22 16.0002 22H4.00015C3.44787 22 3.00015 21.5523 3.00015 21V20C3.00015 19.4477 3.44787 19 4.00015 19V5C4.00015 3.34315 5.3433 2 7.00015 2H13.0002ZM7.00015 4C6.44787 4 6.00015 4.44772 6.00015 5V9C6.00015 9.55228 6.44787 10 7.00015 10H13.0002C13.5524 10 14.0002 9.55228 14.0002 9V5C14.0002 4.44772 13.5524 4 13.0002 4H7.00015Z"
          fill={color || theme.iconPrimary}
        />
      )}
    </Svg>
  )
}

export default React.memo(GasTankIcon)
