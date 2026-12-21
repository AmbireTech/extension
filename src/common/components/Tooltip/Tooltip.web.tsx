import React from 'react'
import { Tooltip as ReactTooltip } from 'react-tooltip'

import { getTextTypeStyle } from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { BORDER_RADIUS_PLAIN_CARD } from '@common/styles/utils/common'
import { Portal } from '@gorhom/portal'

import type { TooltipProps } from './Tooltip'

// Without its line height: a unitless CSS line height would multiply the size
const { fontSize: BODY_FONT_SIZE, fontFamily: BODY_FONT_FAMILY } = getTextTypeStyle('body')

const TooltipInner = ({ tooltipRef, style, border, ...rest }: TooltipProps) => {
  const { theme } = useTheme()

  return (
    <ReactTooltip
      ref={tooltipRef}
      place="top"
      delayShow={150}
      variant="light"
      style={{
        // Never let a tooltip leave the viewport - in narrow surfaces (extension popup,
        // narrow side panel) the window itself can be slimmer than the 380px max width
        maxWidth: 'min(380px, calc(100vw - 48px))',
        fontSize: BODY_FONT_SIZE,
        fontFamily: BODY_FONT_FAMILY,
        backgroundColor: theme.primaryBackground as any,
        color: theme.secondaryText as any,
        borderRadius: BORDER_RADIUS_PLAIN_CARD,
        zIndex: 1000,
        boxShadow: '0px 4px 8px #1418333D',
        ...style
      }}
      opacity={1}
      border={border || `1px solid ${theme.separator as any}`}
      {...rest}
    />
  )
}

const Tooltip = ({ tooltipRef, withPortal = true, style, ...rest }: TooltipProps) => {
  if (!withPortal)
    return <TooltipInner withPortal={withPortal} tooltipRef={tooltipRef} style={style} {...rest} />

  return (
    <Portal hostName="global">
      <TooltipInner withPortal={withPortal} tooltipRef={tooltipRef} style={style} {...rest} />
    </Portal>
  )
}

export default Tooltip
