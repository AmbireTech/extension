import React, { FC, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'

import { Hex } from '@ambire-common/interfaces/hex'
import RetryIcon from '@common/assets/svg/RetryIcon'
import AlertVertical from '@common/components/AlertVertical'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type FailedProps = {
  title: string
  errorMessage: string
  toToken?: {
    chainId: string
    address: Hex
  }
  amount?: string
  handleClose?: () => void
  alertStyle?: ViewStyle
  // When retrying a failed swap & bridge route, the route it belongs to is no
  // longer relevant and should be disposed of (removes the "Failed bridge" banner
  // and the stale Activity failed banner/badge for the original transaction).
  activeRouteIdToDelete?: string
}

const Failed: FC<FailedProps> = ({
  title,
  errorMessage,
  handleClose,
  toToken,
  amount,
  alertStyle,
  activeRouteIdToDelete
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { dispatch: swapAndBridgeDispatch } = useController('SwapAndBridgeController')
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: hexToRgba(theme.primaryAccent, 0.08),
      to: hexToRgba(theme.primaryAccent, 0.2)
    }
  })

  useEffect(() => {
    playHaptic('error')
  }, [])

  // Capped to the screen's width and shrinking with it, so a long message wraps instead of
  // pushing the alert to the edges
  return (
    <View style={{ maxWidth: '100%' }}>
      <View
        style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyCenter, spacings.mbLg]}
      >
        <AlertVertical
          size="md"
          title={title}
          text={errorMessage}
          style={{ flexShrink: 1, ...alertStyle }}
        >
          {!!toToken && (
            <AnimatedPressable
              style={{
                borderRadius: 50,
                ...flexbox.directionRow,
                ...flexbox.alignCenter,
                ...spacings.pvSm,
                ...spacings.ph,
                ...spacings.mt,
                ...animStyle
              }}
              onPress={() => {
                swapAndBridgeDispatch({
                  type: 'method',
                  params: {
                    method: 'updateForm',
                    args: [
                      {
                        toSelectedTokenAddr: toToken?.address,
                        toChainId: BigInt(toToken?.chainId),
                        fromAmount: amount,
                        activeRouteIdToDelete
                      },
                      {
                        shouldIncrementFromAmountUpdateCounter: true
                      }
                    ]
                  }
                })
                if (handleClose) handleClose()
              }}
              {...bindAnim}
            >
              <Text fontSize={12} weight="medium" color={theme.primaryAccent} style={spacings.mrTy}>
                {t('Retry')}
              </Text>
              <RetryIcon color={theme.primaryAccent} />
            </AnimatedPressable>
          )}
        </AlertVertical>
      </View>
    </View>
  )
}

export default Failed
