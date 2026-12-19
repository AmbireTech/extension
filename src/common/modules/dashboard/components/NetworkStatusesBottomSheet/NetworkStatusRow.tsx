import React, { FC, ReactNode, useEffect, useState } from 'react'
import { Animated, ColorValue, View, ViewStyle } from 'react-native'

import { PortfolioNetworkResult } from '@ambire-common/libs/portfolio/interfaces'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import spacings, { ROW_TWO_LINES_MIN_HEIGHT } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import { formatResultTime, getCellStyle, getTimeAgo } from './helpers'

const LastUpdatedAtElapsed: FC<{ lastUpdatedAt?: number }> = ({ lastUpdatedAt }) => {
  const [elapsed, setElapsed] = useState(lastUpdatedAt ? getTimeAgo(new Date(lastUpdatedAt)) : '')

  useEffect(() => {
    if (!lastUpdatedAt) {
      setElapsed('')
      return
    }

    setElapsed(getTimeAgo(new Date(lastUpdatedAt)))

    const interval = setInterval(() => {
      setElapsed(getTimeAgo(new Date(lastUpdatedAt)))
    }, 5000)

    return () => clearInterval(interval)
  }, [lastUpdatedAt])

  if (!lastUpdatedAt) return null

  return (
    <Text fontSize={10} appearance="secondaryText">
      {elapsed}
    </Text>
  )
}

/** A pill in a network's row. `label`, when given, replaces the time. */
export const Cell: FC<{
  backgroundColor: ColorValue
  time?: number
  label?: string
  color: ColorValue
  style?: ViewStyle
}> = ({ backgroundColor, time, label, color, style = {} }) => (
  <View style={{ flex: 1, alignItems: 'center', ...style }}>
    <View
      style={{
        backgroundColor: backgroundColor,
        ...(isMobile ? spacings.phMi : spacings.phTy),
        ...spacings.pvMi,
        // About 22 / 25 tall: the text's line plus 4 above and below
        borderRadius: getPillRadius(isMobile ? 22 : 25),
        minWidth: isMobile ? 52 : 60,
        alignItems: 'center'
      }}
    >
      <Text fontSize={isMobile ? 10 : 12} weight="medium" style={{ color: color }}>
        {label ?? (time ? formatResultTime(time) : 'Skipped')}
      </Text>
    </View>
  </View>
)

/** A statuses table row: network icon, name and last read time (pulsing while loading). */
export const NetworkStatusRowShell: FC<{
  networkKey: string
  name: string
  lastUpdatedAt?: number
  isLoading: boolean
  theme: ReturnType<typeof useTheme>['theme']
  children: ReactNode
}> = ({ networkKey, name, lastUpdatedAt, isLoading, theme, children }) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pulseOpacityAnim = new Animated.Value(0.7)

  useEffect(() => {
    if (isLoading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseOpacityAnim, {
            toValue: 0.7,
            duration: 400,
            useNativeDriver: true
          }),
          Animated.timing(pulseOpacityAnim, {
            toValue: 0.3,
            duration: 400,
            useNativeDriver: true
          })
        ])
      ).start()
    } else {
      pulseOpacityAnim.stopAnimation()
      pulseOpacityAnim.setValue(0.7)
    }
  }, [isLoading, pulseOpacityAnim])

  return (
    <Animated.View
      key={networkKey}
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        spacings.mbTy,
        // A two-line row: the header lines its columns up with the same 16
        spacings.ph,
        spacings.pvSm,
        { minHeight: ROW_TWO_LINES_MIN_HEIGHT, borderRadius: BORDER_RADIUS_CARD },
        {
          backgroundColor: theme.secondaryBackground,
          opacity: isLoading ? pulseOpacityAnim : 1
        }
      ]}
    >
      {/* Network data */}
      <View style={[{ flex: 1.75 }, flexbox.directionRow, flexbox.alignCenter]}>
        <NetworkIcon id={networkKey} size={32} scale={0.7} style={spacings.mrSm} />
        <View>
          <Text fontSize={14} weight="medium">
            {name}
          </Text>
          <LastUpdatedAtElapsed lastUpdatedAt={lastUpdatedAt} />
        </View>
      </View>
      {children}
    </Animated.View>
  )
}

const NetworkStatusRow: FC<{
  networkKey: string
  name: string
  lastUpdatedAt?: number
  totalTime: number
  isLoading: boolean
  result?: PortfolioNetworkResult
  theme: ReturnType<typeof useTheme>['theme']
}> = ({ networkKey, name, lastUpdatedAt, totalTime, isLoading, result, theme }) => {
  const discoveryStyle = result
    ? getCellStyle(result.discoveryTime, 'discovery', theme)
    : getCellStyle(0, 'discovery', theme)
  const priceStyle = result
    ? getCellStyle(result.priceUpdateTime, 'priceUpdate', theme)
    : getCellStyle(0, 'priceUpdate', theme)
  const oracleStyle = result
    ? getCellStyle(result.oracleCallTime, 'oracleCall', theme)
    : getCellStyle(0, 'oracleCall', theme)

  return (
    <NetworkStatusRowShell
      networkKey={networkKey}
      name={name}
      lastUpdatedAt={lastUpdatedAt}
      isLoading={isLoading}
      theme={theme}
    >
      {/* Time taken */}
      {result ? (
        <>
          <Cell
            backgroundColor="transparent"
            time={totalTime}
            color={theme.secondaryText}
            style={isMobile ? {} : { flex: 1.5 }}
          />
          <Cell
            backgroundColor={discoveryStyle.backgroundColor}
            time={result?.discoveryTime}
            color={discoveryStyle.color}
          />
          <Cell
            backgroundColor={priceStyle.backgroundColor}
            time={result?.priceUpdateTime}
            color={priceStyle.color}
          />
          <Cell
            backgroundColor={oracleStyle.backgroundColor}
            time={result?.oracleCallTime}
            color={oracleStyle.color}
          />
        </>
      ) : (
        <Text fontSize={12} appearance="secondaryText" style={{ flex: 4, textAlign: 'center' }}>
          No data
        </Text>
      )}
    </NetworkStatusRowShell>
  )
}

export default NetworkStatusRow
