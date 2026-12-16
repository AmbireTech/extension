import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

// The shield is drawn edge to edge, so it is scaled down to fill the box like the other icons
const SHIELD_SCALE = 0.914

/** A shield with the Privacy Pools logo inside, the icon of the Privacy Pools accounts. */
const PrivacyPoolsIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <G transform={`translate(3.545 2.54) scale(${SHIELD_SCALE})`}>
        <Path
          stroke={iconColor}
          strokeWidth={getGlyphStrokeWidth(24, width) / SHIELD_SCALE}
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10.029 0.602918L17.2597 2.54729C17.6964 2.66474 18 3.06071 18 3.51298V11.3149C18 13.3128 17.0055 15.1796 15.3475 16.2943L9.80791 20.0184C9.47055 20.2452 9.02945 20.2452 8.69208 20.0184L3.15251 16.2943C1.49446 15.1796 0.5 13.3128 0.5 11.3149V3.51298C0.5 3.06071 0.803559 2.66474 1.24032 2.54729L8.47095 0.602918C8.98125 0.465694 9.51875 0.465694 10.029 0.602918Z"
        />
        <Path
          fill={iconColor}
          d="M7.81527 4.66241C7.90084 4.70404 7.942 4.80245 7.91052 4.89062L6.97167 7.51562L7.94372 9.3111L5.30672 10.7226C5.26161 10.747 5.20755 10.7519 5.15828 10.7371C5.10904 10.7221 5.06765 10.6879 5.04448 10.6429L4.45816 9.49704C4.4278 9.43776 4.43187 9.36639 4.4693 9.3111L7.57283 4.72641C7.62573 4.64876 7.72959 4.62109 7.81527 4.66241Z"
        />
        <Path
          fill={iconColor}
          d="M12.5676 7.963C12.6541 7.94454 12.7426 7.98733 12.7804 8.06563L14.7942 12.2409C14.8283 12.3124 14.8125 12.3984 14.7546 12.4534L9.3861 17.5295C9.33147 17.581 9.24955 17.5956 9.17952 17.5669C9.10931 17.5379 9.06206 17.4699 9.06201 17.3955V14.2549V12.5624L12.4192 9.53629V8.14411C12.4192 8.05727 12.4808 7.98194 12.5676 7.963Z"
        />
        <Path
          fill={iconColor}
          d="M9.16808 2.58491C9.25694 2.56809 9.34645 2.61548 9.38084 2.6972L11.6198 8.01837C11.6391 8.0644 11.6386 8.11635 11.6185 8.16206L8.01151 16.3497C7.98687 16.4051 7.9361 16.4462 7.87544 16.4583C7.81468 16.4705 7.75097 16.4517 7.70597 16.41L4.30922 13.2586C4.23981 13.1942 4.23015 13.0888 4.28696 13.0135L8.98996 6.79886L9.0147 2.76603L9.02583 2.70324C9.04822 2.64372 9.10134 2.59762 9.16808 2.58491Z"
        />
      </G>
    </Svg>
  )
}

export default React.memo(PrivacyPoolsIcon)
