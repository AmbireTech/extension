import React, { memo, useCallback, useMemo } from 'react'
import { Image, View } from 'react-native'
import { SvgUri } from 'react-native-svg'

import { HumanizerVisualization } from '@ambire-common/libs/humanizer/interfaces'
import { getRowLabel, getRowValues } from '@ambire-common/libs/humanizer/utils'
import {
  getRowInlineValues,
  MOBILE_VISUALIZATION_TEXT_TYPE,
  shouldShowSummaryRowLabel
} from '@common/components/HumanizedVisualization/StructuredVisualization/helpers'
import Text, { TextType } from '@common/components/Text'
import spacings, { SPACING_MI } from '@common/styles/spacings'
import common, { getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'

import { Props } from './MobileSummaryVisualization'

const MobileSummaryVisualization = ({
  item,
  summaryRows,
  spenderRow,
  renderValue,
  hideTitle,
  dappIconSize
}: Props) => {
  const isDappIconHidden = useIsDappIconHidden()
  // The icon of the app that made the request, see `useIsDappIconHidden`
  const dappIconUri = isDappIconHidden ? undefined : item.dapp?.icon
  const dappIconStyle = useMemo(
    () => ({
      width: dappIconSize,
      height: dappIconSize,
      borderRadius: getIconTileRadius(dappIconSize)
    }),
    [dappIconSize]
  )
  const dappIconSource = useMemo(() => ({ uri: dappIconUri || '' }), [dappIconUri])
  const isDappIconSvg = useMemo(() => {
    const icon = dappIconUri?.toLowerCase()

    return icon?.endsWith('.svg') || icon?.includes('.svg?')
  }, [dappIconUri])
  const renderValues = useCallback(
    (values: HumanizerVisualization[], overrideTextType?: TextType) => (
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.justifyEnd,
          flexbox.wrap,
          { minWidth: 0, flexShrink: 1 }
        ]}
      >
        {values.map((value, index) => (
          <View key={value.id} style={[{ minWidth: 0, flexShrink: 1 }, index > 0 && spacings.mlTy]}>
            {renderValue(value, overrideTextType)}
          </View>
        ))}
      </View>
    ),
    [renderValue]
  )
  // Same reasoning as the desktop StructuredVisualization: render
  // `item.intent` via the shared `renderValue`, so a `type: 'token'`
  // part gets a live decimals/symbol lookup - covers both the plain `[action]`
  // form and the richer interpolated breakdown through the same path.
  const renderTitleParts = useCallback(
    (overrideTextType?: TextType) =>
      item.intent.length ? (
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            flexbox.wrap,
            // The parts carry no surrounding whitespace of their own, so the
            // spacing between them is the layout's job
            { minWidth: 0, flexShrink: 1, gap: SPACING_MI }
          ]}
        >
          {item.intent.map((part) => renderValue(part, overrideTextType))}
        </View>
      ) : null,
    [item.intent, renderValue]
  )

  return (
    <View style={{ width: '100%', minWidth: 0 }}>
      {!hideTitle && (
        <View style={[flexbox.directionRow, flexbox.alignStart, { width: '100%', minWidth: 0 }]}>
          {!!dappIconUri && (
            <View style={[spacings.mrTy, dappIconStyle, common.hidden]}>
              {isDappIconSvg ? (
                <SvgUri uri={dappIconUri} width={dappIconSize} height={dappIconSize} />
              ) : (
                <Image source={dappIconSource} style={dappIconStyle} resizeMode="contain" />
              )}
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            {renderTitleParts(MOBILE_VISUALIZATION_TEXT_TYPE)}
          </View>
        </View>
      )}
      {spenderRow && (
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            flexbox.justifySpaceBetween,
            spacings.mtMi,
            { width: '100%', minWidth: 0 }
          ]}
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter, { flexShrink: 0 }]}>
            <Text
              type="caption"
              appearance="secondaryText"
              numberOfLines={1}
              style={[spacings.mrTy, { flexShrink: 0 }]}
            >
              {getRowLabel(spenderRow)}
            </Text>
          </View>
          {renderValues(getRowInlineValues(spenderRow), MOBILE_VISUALIZATION_TEXT_TYPE)}
        </View>
      )}
      {summaryRows.map((row) => (
        <View
          key={`${item.id}-mobile-summary-${getRowLabel(row)}-${getRowValues(row)
            .map((value) => value.id)
            .join('-')}`}
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            flexbox.justifySpaceBetween,
            { width: '100%', minWidth: 0 },
            spacings.mtTy
          ]}
        >
          {shouldShowSummaryRowLabel(item, row) && (
            <Text
              type="caption"
              appearance="secondaryText"
              numberOfLines={1}
              style={[spacings.mrTy, { flexShrink: 0 }]}
            >
              {getRowLabel(row)}
            </Text>
          )}
          {renderValues(getRowInlineValues(row), MOBILE_VISUALIZATION_TEXT_TYPE)}
        </View>
      ))}
    </View>
  )
}

export default memo(MobileSummaryVisualization)
