import { formatUnits } from 'ethers'
import React, { FC, memo, useCallback, useMemo } from 'react'
import { View } from 'react-native'

import { MAX_DISPLAYED_NESTED_CALLDATA_DEPTH } from '@ambire-common/libs/humanizer/erc7730/consts'
import {
  HumanizerStructuredVisualization,
  HumanizerVisualization
} from '@ambire-common/libs/humanizer/interfaces'
import { getRowLabel, getRowValues } from '@ambire-common/libs/humanizer/utils'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import useNetworksContext from '@benzin/hooks/useBenzinNetworksContext'
import ChainVisualization from '@common/components/HumanizedVisualization/ChainVisualization'
import DeadlineItem from '@common/components/HumanizedVisualization/DeadlineItem'
import EditApproval from '@common/components/HumanizedVisualization/EditApproval'
import { StructuredVisualizationProps } from '@common/components/HumanizedVisualization/StructuredVisualization/interfaces'
import MobileSummaryVisualization from '@common/components/HumanizedVisualization/StructuredVisualization/MobileSummaryVisualization'
import HumanizerAddress from '@common/components/HumanizerAddress'
import ManifestImage from '@common/components/ManifestImage'
import Text from '@common/components/Text'
import TokenOrNft from '@common/components/TokenOrNft'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_MI, SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { BORDER_RADIUS_INNER_CARD, getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import ImageIcon from '@web/assets/svg/ImageIcon'

import { COLLECTIBLE_SIZE } from '../../Collectible/styles'

import {
  getDetailedActionParts,
  getDetailedRows,
  getDetailedValueLines,
  getIntentText,
  getRowInlineValues,
  getVisualizationAddressTestID,
  getVisualizationRowTestID,
  getSpenderRow,
  getSummaryRows,
  getNestedCallVisualization,
  getVisibleRowsExcludingIntentFields,
  hasNativeValueRow,
  hasTokenValue,
  isNestedCallRow,
  MOBILE_VISUALIZATION_TEXT_SIZE,
  shouldShowSpenderRowInSummary,
  shouldShowSummaryRowLabel
} from './helpers'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const withMobileSummaryLayout = isMobile

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks
// A nested visualization is laid out as an indent, then a gutter holding the connector line and
// arrow, then its content.
const NESTED_CONNECTOR_WIDTH = 18

const stopPropagation = (event: React.MouseEvent) => {
  event.stopPropagation()
}

/** The color of a text part: a warning stands out, a label is quiet and an action is the accent. */
const getTextPartColor = (
  part: HumanizerVisualization,
  theme: ReturnType<typeof useTheme>['theme']
) => {
  if (part.warning) return theme.warningText
  if (part.type === 'label') return theme.secondaryText
  if (part.type === 'action') return theme.secondaryAccent400

  return theme.primaryText
}

const getTextPartWeight = (part: HumanizerVisualization, isLinePart: boolean) => {
  if (part.isBold || part.type === 'action') return 'semiBold'

  return isLinePart ? 'regular' : 'medium'
}

const StructuredVisualization: FC<StructuredVisualizationProps> = ({
  item,
  chainId,
  sizeMultiplierSize,
  textSize,
  mode = 'summary',
  editApprovalCallInfo,
  hideNestedRows = false,
  hideMobileSummaryTitle = false,
  isTransactionSummaryLayout = false,
  hasTransactionSummaryHeaderRightControl = false,
  dappIconSize = 24 * sizeMultiplierSize,
  transactionSummarySection = 'all',
  showDescriptionTitle = false,
  titleTextSize = textSize,
  labelTextSize = textSize,
  labelWeight,
  nestingDepth = 0,
  type = 'default',
  imageSize = 36
}) => {
  const isDappIconHidden = useIsDappIconHidden()
  // The icon of the app that made the request, see `useIsDappIconHidden`
  const dappIcon = isDappIconHidden ? undefined : item.dapp?.icon
  const { isCompactLayout: withMobileLayout, isNarrowWebLayout } = useCompactLayout()
  const nestedRowIndent = isNarrowWebLayout ? 0 : SPACING_SM
  // A `call` row the legacy modules humanized renders as one flat line, so it has no nested
  // visualization to draw a connector for. It still stands for one embedded call, so it takes the
  // same left offset and stays aligned with the nested calls beside it.
  const flatCallRowIndent = {
    paddingLeft: nestedRowIndent + NESTED_CONNECTOR_WIDTH + SPACING_TY
  }
  const { theme } = useTheme()
  const { t } = useTranslation()
  const { state: controllerNetworks } = useController('NetworksController', selectNetworks)
  const { benzinNetworks } = useNetworksContext()
  const networks = controllerNetworks ?? benzinNetworks
  const shouldHideTransactionSummaryTitle = withMobileLayout && hideMobileSummaryTitle
  const shouldShowTransactionSummaryTitle =
    !shouldHideTransactionSummaryTitle && transactionSummarySection !== 'rows'
  const shouldShowTransactionSummaryRows = transactionSummarySection !== 'title'
  const nativeAssetSymbol = useMemo(
    () => networks.find((network) => network.chainId === chainId)?.nativeAssetSymbol,
    [chainId, networks]
  )
  const hasNativeValueRowInItem = useMemo(() => hasNativeValueRow(item), [item])
  const getTransactionSummaryRowLabel = useCallback(
    (label: string) => {
      if (!hasNativeValueRowInItem) return label

      // better presentation labels for approvals with native
      if (label === 'Amount') return t('Token Amount')
      if (label === 'Send' && nativeAssetSymbol) {
        return t('{{nativeAssetSymbol}} Amount', { nativeAssetSymbol })
      }

      return label
    },
    [hasNativeValueRowInItem, nativeAssetSymbol, t]
  )
  const detailedRows = useMemo(
    () => getDetailedRows(item).filter((row) => !hideNestedRows || !isNestedCallRow(row)),
    [hideNestedRows, item]
  )
  const intentText = getIntentText(item)
  const shouldShowDescriptionTitle =
    showDescriptionTitle &&
    !!intentText?.trim() &&
    (detailedRows[0] ? getRowLabel(detailedRows[0]).trim() : '') !== intentText.trim()
  // Rows shown directly under the transaction-summary title/intent should not repeat
  // values already rendered as part of the interpolated intent (item.intent).
  const visibleRows = useMemo(() => getVisibleRowsExcludingIntentFields(item), [item])
  const renderValue = useCallback(
    (
      valueItem: HumanizerVisualization,
      overrideTextSize = textSize,
      // A part of a one-line visualization, which keeps the logos and each part its own spacing
      isLinePart = false
    ): React.ReactNode => {
      if (!valueItem || ('isHidden' in valueItem && valueItem.isHidden)) return null

      const lineSpacing = isLinePart ? { marginRight: SPACING_TY * sizeMultiplierSize } : undefined

      if (valueItem.type === 'token') {
        const tokenChainId = valueItem.chainId || chainId
        // Only with a price and decimals the humanizer vouched for, so it is never a guess. Not when
        // a text such as "Unlimited" replaces the amount: the value of the real amount means nothing
        const usdValue =
          valueItem.usdPrice !== undefined && valueItem.tokenInfo && !valueItem.amountLabel ? (
            <Text
              fontSize={overrideTextSize}
              weight="medium"
              appearance="primaryText"
              style={spacings.mrTy}
            >
              {formatDecimals(
                Number(formatUnits(valueItem.value, valueItem.tokenInfo.decimals)) *
                  valueItem.usdPrice,
                'value'
              )}
            </Text>
          ) : null
        const shouldShowEditApproval =
          !!editApprovalCallInfo &&
          valueItem.address.toLowerCase() === editApprovalCallInfo.token.toLowerCase()

        if (isLinePart) {
          return (
            <React.Fragment key={valueItem.id}>
              <TokenOrNft
                sizeMultiplierSize={sizeMultiplierSize}
                value={valueItem.value}
                address={valueItem.address}
                textSize={overrideTextSize}
                chainId={tokenChainId}
                knownTokenInfo={valueItem.tokenInfo}
                amountLabel={valueItem.amountLabel}
              />
              {usdValue}
              {shouldShowEditApproval && (
                <EditApproval
                  editCall={editApprovalCallInfo.setter}
                  token={editApprovalCallInfo.token}
                  value={editApprovalCallInfo.amount}
                  chainId={tokenChainId}
                  id={editApprovalCallInfo.callId}
                />
              )}
            </React.Fragment>
          )
        }

        if (mode === 'summary') {
          return (
            <View
              key={valueItem.id}
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                flexbox.justifyEnd,
                {
                  minWidth: 0,
                  maxWidth: '100%',
                  flexShrink: 1
                }
              ]}
            >
              {usdValue}
              <TokenOrNft
                sizeMultiplierSize={sizeMultiplierSize}
                value={valueItem.value}
                address={valueItem.address}
                textSize={overrideTextSize}
                chainId={tokenChainId}
                tokenMarginRight={0}
                tokenIconContainerSize={20}
                knownTokenInfo={valueItem.tokenInfo}
                amountLabel={valueItem.amountLabel}
              />
              {shouldShowEditApproval && (
                <EditApproval
                  editCall={editApprovalCallInfo.setter}
                  token={editApprovalCallInfo.token}
                  value={editApprovalCallInfo.amount}
                  chainId={tokenChainId}
                  id={editApprovalCallInfo.callId}
                  style={[spacings.mlTy, spacings.mr0]}
                />
              )}
            </View>
          )
        }

        return (
          <View
            key={valueItem.id}
            style={[
              flexbox.alignEnd,
              {
                minWidth: 0,
                maxWidth: '100%'
              }
            ]}
          >
            <View
              style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyEnd, flexbox.wrap]}
            >
              {usdValue}
              <TokenOrNft
                sizeMultiplierSize={sizeMultiplierSize}
                value={valueItem.value}
                address={valueItem.address}
                textSize={overrideTextSize}
                chainId={tokenChainId}
                tokenMarginRight={0}
                tokenIconContainerSize={20}
                knownTokenInfo={valueItem.tokenInfo}
                amountLabel={valueItem.amountLabel}
              />
              {shouldShowEditApproval && (
                <EditApproval
                  editCall={editApprovalCallInfo.setter}
                  token={editApprovalCallInfo.token}
                  value={editApprovalCallInfo.amount}
                  chainId={tokenChainId}
                  id={editApprovalCallInfo.callId}
                  style={[spacings.mlTy, spacings.mr0]}
                />
              )}
            </View>
          </View>
        )
      }

      if (valueItem.type === 'address' && valueItem.address) {
        if (isLinePart) {
          return (
            <View key={valueItem.id} style={[{ flexShrink: 1 }, lineSpacing]}>
              <HumanizerAddress
                address={valueItem.address}
                chainId={valueItem.chainId || chainId}
                fontSize={overrideTextSize}
                actionsMode="inline"
                testID={getVisualizationAddressTestID(valueItem.address)}
                isLocalLabelOnly={valueItem.isLocalLabelOnly}
                verification={valueItem.verification}
              />
            </View>
          )
        }

        return (
          <HumanizerAddress
            key={valueItem.id}
            address={valueItem.address}
            chainId={valueItem.chainId || chainId}
            fontSize={overrideTextSize}
            actionsMode="inline"
            shouldWrapInlineActions={false}
            hideLogo
            testID={getVisualizationAddressTestID(valueItem.address)}
            isLocalLabelOnly={valueItem.isLocalLabelOnly}
            verification={valueItem.verification}
          />
        )
      }

      if (valueItem.type === 'chain' && valueItem.chainId) {
        return (
          <ChainVisualization
            chainId={valueItem.chainId}
            key={valueItem.id}
            marginRight={lineSpacing?.marginRight ?? 0}
            textSize={overrideTextSize}
          />
        )
      }

      if (valueItem.type === 'deadline' && valueItem.value && type === 'default') {
        return (
          <DeadlineItem
            key={valueItem.id}
            deadline={valueItem.value}
            textSize={overrideTextSize}
            marginRight={lineSpacing?.marginRight ?? 0}
          />
        )
      }

      if (valueItem.type === 'image' && valueItem.content) {
        return (
          <ManifestImage
            key={valueItem.id}
            uri={valueItem.content}
            containerStyle={isLinePart ? spacings.mrSm : undefined}
            size={imageSize}
            skeletonAppearance="primaryBackground"
            fallback={() => (
              <View
                style={[
                  flexbox.flex1,
                  flexbox.center,
                  { backgroundColor: theme.primaryBackground, width: '100%' }
                ]}
              >
                <ImageIcon
                  color={theme.secondaryText}
                  width={COLLECTIBLE_SIZE / 2}
                  height={COLLECTIBLE_SIZE / 2}
                />
              </View>
            )}
            imageStyle={{
              borderRadius: BORDER_RADIUS_INNER_CARD,
              backgroundColor: 'transparent',
              marginRight: 0
            }}
          />
        )
      }

      if (valueItem.type === 'link' && valueItem.url) {
        const { url } = valueItem
        const linkText = (
          <Text
            fontSize={overrideTextSize}
            weight="semiBold"
            appearance="successText"
            onPress={isMobile ? () => openInTab({ url }) : undefined}
          >
            {valueItem.content}
          </Text>
        )

        if (isMobile) {
          return (
            <View key={valueItem.id} style={[{ maxWidth: '100%' }, lineSpacing]}>
              {linkText}
            </View>
          )
        }

        return (
          <a
            key={valueItem.id}
            onClick={stopPropagation}
            style={{ maxWidth: '100%', ...lineSpacing }}
            href={url}
          >
            {linkText}
          </a>
        )
      }

      // Where the humanizer wanted the line to end. In a wrapping line of parts it takes the
      // whole width, so the parts after it start a new line
      if (valueItem.type === 'break') {
        return <View key={valueItem.id} style={{ flexBasis: '100%', height: 0 }} />
      }

      if (valueItem.content) {
        return (
          <Text
            key={valueItem.id}
            fontSize={overrideTextSize}
            weight={getTextPartWeight(valueItem, isLinePart)}
            color={getTextPartColor(valueItem, theme)}
            style={[
              isLinePart
                ? { maxWidth: '100%' }
                : { textAlign: 'right', flexShrink: 1, minWidth: 0 },
              lineSpacing,
              valueItem.mlMi && spacings.mlMi
            ]}
          >
            {valueItem.content}
          </Text>
        )
      }

      return null
    },
    [chainId, editApprovalCallInfo, imageSize, mode, sizeMultiplierSize, textSize, theme, type]
  )

  // Renders `item.intent` (e.g. "Swap {amount} for at least {amount}")
  // as inline parts instead of a single string, reusing `renderValue` so a
  // `type: 'token'` part gets the same live decimals/symbol/price lookup as a
  // row value - this doesn't depend on a static token registry being
  // exhaustive. Handles both display modes: the plain `[action]` form and the
  // richer interpolated breakdown both render through the same path.
  const renderTitleParts = useCallback(
    (overrideTextSize: number) =>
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
          {item.intent.map((part) => renderValue(part, overrideTextSize))}
        </View>
      ) : null,
    [item.intent, renderValue]
  )

  const renderDetailedValueLine = useCallback(
    (values: HumanizerVisualization[], alignment: 'start' | 'end' = 'end') => (
      <View
        key={values.map((value) => value.id).join('-')}
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          alignment === 'start' ? flexbox.justifyStart : flexbox.justifyEnd,
          flexbox.wrap,
          {
            minWidth: 0,
            maxWidth: '100%',
            gap: SPACING_TY
          }
        ]}
      >
        {values.map((value) => {
          const renderedValue = renderValue(value)
          if (!renderedValue) return null

          return (
            <View key={value.id} style={{ flexShrink: 1, minWidth: 0 }}>
              {renderedValue}
            </View>
          )
        })}
      </View>
    ),
    [renderValue]
  )
  const renderNestedVisualization = useCallback(
    (nestedVisualization: HumanizerStructuredVisualization, nestedIndex: number) => {
      // The humanizer decodes all the levels of calls hidden in other calls, but showing
      // all of them makes the transaction unreadable, so the deepest ones are replaced
      // with a short note.
      if (nestingDepth >= MAX_DISPLAYED_NESTED_CALLDATA_DEPTH) {
        return (
          <Text
            key={nestedVisualization.id}
            fontSize={textSize}
            weight="medium"
            color={theme.secondaryText}
            style={[spacings.plSm, nestedIndex > 0 && spacings.mtTy]}
          >
            {t('More transactions are hidden inside this one')}
          </Text>
        )
      }

      const nestedTitle = getIntentText(nestedVisualization)?.trim()
      const shouldShowNestedConnector = getDetailedRows(nestedVisualization).some(
        (row) => !nestedTitle || getRowLabel(row).trim() !== nestedTitle
      )

      return (
        <View
          key={nestedVisualization.id}
          style={[
            flexbox.directionRow,
            flexbox.alignStart,
            {
              width: '100%',
              minWidth: 0,
              paddingLeft: nestedRowIndent
            },
            nestedIndex > 0 && {
              marginTop: SPACING_TY,
              paddingTop: SPACING_TY
            }
          ]}
        >
          <View
            style={[
              flexbox.alignCenter,
              {
                alignSelf: 'stretch',
                width: NESTED_CONNECTOR_WIDTH,
                marginRight: SPACING_TY
              }
            ]}
          >
            {shouldShowNestedConnector && (
              <View
                style={{
                  position: 'absolute',
                  top: SPACING_TY + textSize + 6,
                  bottom: 0,
                  left: 8.5,
                  width: 1,
                  backgroundColor: theme.secondaryBorder
                }}
              />
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <StructuredVisualization
              item={nestedVisualization}
              chainId={chainId}
              sizeMultiplierSize={sizeMultiplierSize}
              textSize={textSize}
              type={type}
              imageSize={imageSize}
              mode="description"
              dappIconSize={dappIconSize}
              showDescriptionTitle
              nestingDepth={nestingDepth + 1}
            />
          </View>
        </View>
      )
    },
    [
      chainId,
      nestedRowIndent,
      dappIconSize,
      imageSize,
      nestingDepth,
      type,
      sizeMultiplierSize,
      t,
      textSize,
      theme.secondaryBorder,
      theme.secondaryText
    ]
  )

  // A visualization with no rows (what most humanizer modules give) is one line of parts that
  // wraps where it does not fit. The parts go directly into the wrapping row of the parent,
  // because one more row around them makes mobile wrap them too early
  if (mode === 'summary' && !isTransactionSummaryLayout && !item.fields.length) {
    return <>{item.intent.map((part) => renderValue(part, textSize, true))}</>
  }

  if (mode === 'summary') {
    if (isTransactionSummaryLayout) {
      const titleTextSize = withMobileLayout ? MOBILE_VISUALIZATION_TEXT_SIZE : textSize + 2
      const valueTextSize = withMobileLayout ? MOBILE_VISUALIZATION_TEXT_SIZE : textSize

      return (
        <View style={{ width: '100%', minWidth: 0 }}>
          {shouldShowTransactionSummaryTitle && (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                {
                  minWidth: 0,
                  paddingRight: hasTransactionSummaryHeaderRightControl ? 28 + SPACING_TY : 0
                }
              ]}
            >
              {!!dappIcon && (
                <ManifestImage
                  uri={dappIcon}
                  containerStyle={[
                    spacings.mrTy,
                    { borderRadius: getIconTileRadius(dappIconSize) }
                  ]}
                  size={dappIconSize}
                  skeletonAppearance="secondaryBackground"
                  imageStyle={{
                    borderRadius: getIconTileRadius(dappIconSize),
                    backgroundColor: 'transparent'
                  }}
                  hideOnError
                />
              )}
              {renderTitleParts(titleTextSize)}
            </View>
          )}
          {shouldShowTransactionSummaryRows && (
            <View
              style={[
                // Only needed when the title sits directly above the rows. When the rows are
                // rendered into their own slot the gap comes from the slot itself.
                shouldShowTransactionSummaryTitle && {
                  marginTop: SPACING_TY
                },
                { width: '100%', minWidth: 0 }
              ]}
            >
              {visibleRows.map((row) => (
                <React.Fragment
                  key={`${item.id}-transaction-summary-${getRowLabel(row)}-${getRowValues(row)
                    .map((value) => value.id)
                    .join('-')}`}
                >
                  {/* Sets the rows from here on apart, where the humanizer groups them */}
                  {!!row.hasSeparatorBefore && (
                    <View
                      style={{
                        height: 1,
                        width: '100%',
                        backgroundColor: theme.secondaryBorder,
                        marginTop: SPACING_SM
                      }}
                    />
                  )}
                  <View
                    testID={getVisualizationRowTestID(getRowLabel(row))}
                    style={[
                      flexbox.directionRow,
                      flexbox.alignCenter,
                      flexbox.justifySpaceBetween,
                      // The same gap at every text size, as in the rest of the summary
                      { marginTop: SPACING_SM },
                      { width: '100%', minWidth: 0 }
                    ]}
                  >
                    {!!getRowLabel(row).trim() && (
                      <Text
                        fontSize={12}
                        weight={labelWeight ?? 'regular'}
                        appearance="secondaryText"
                        style={[spacings.mrSm, { flexShrink: 1 }]}
                      >
                        {getTransactionSummaryRowLabel(getRowLabel(row))}
                      </Text>
                    )}
                    <View
                      style={[
                        flexbox.directionRow,
                        flexbox.alignCenter,
                        flexbox.justifyEnd,
                        flexbox.wrap,
                        { minWidth: 0, flexShrink: 1 }
                      ]}
                    >
                      {row.content.type === 'single' && !!row.content.valuePrefix && (
                        <Text
                          fontSize={valueTextSize}
                          weight="medium"
                          appearance="primaryText"
                          style={spacings.mrTy}
                        >
                          {t(row.content.valuePrefix)}
                        </Text>
                      )}
                      {getRowInlineValues(row).map((value, valueIndex) => (
                        // `flexShrink`/`minWidth` let the wrapper shrink below the value's
                        // content width. Without them a long unbreakable value (e.g. a
                        // non-EVM recipient hash) keeps its full width and, because the
                        // container is right-aligned, overflows to the left over the label.
                        <View
                          key={value.id}
                          style={[{ flexShrink: 1, minWidth: 0 }, valueIndex > 0 && spacings.mlTy]}
                        >
                          {renderValue(value, valueTextSize)}
                        </View>
                      ))}
                    </View>
                  </View>
                </React.Fragment>
              ))}
            </View>
          )}
        </View>
      )
    }

    const summaryRows = getSummaryRows(item)
    const shouldStackSummaryRows = summaryRows.length > 1 && summaryRows.every(hasTokenValue)
    const spenderRow = shouldShowSpenderRowInSummary(item) ? getSpenderRow(item) : undefined
    const subtitleTextSize = Math.max(textSize - 3, 11)

    if (withMobileSummaryLayout) {
      return (
        <MobileSummaryVisualization
          item={item}
          summaryRows={summaryRows}
          spenderRow={spenderRow}
          sizeMultiplierSize={sizeMultiplierSize}
          textSize={textSize}
          renderValue={renderValue}
          hideTitle={hideMobileSummaryTitle}
          dappIconSize={dappIconSize}
        />
      )
    }

    return (
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.justifySpaceBetween,
          {
            width: '100%',
            minWidth: 0,
            alignItems: 'center'
          }
        ]}
      >
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            {
              minWidth: 0,
              flex: 1,
              flexShrink: 1,
              marginRight: SPACING_SM
            }
          ]}
        >
          {!!dappIcon && (
            <ManifestImage
              uri={dappIcon}
              containerStyle={{
                marginRight: SPACING_TY,
                borderRadius: getIconTileRadius(dappIconSize)
              }}
              size={dappIconSize}
              skeletonAppearance="secondaryBackground"
              imageStyle={{
                borderRadius: getIconTileRadius(dappIconSize),
                backgroundColor: 'transparent'
              }}
              hideOnError
            />
          )}
          <View
            style={[
              {
                minWidth: 0,
                flexShrink: 1
              }
            ]}
          >
            {renderTitleParts(textSize + 2)}
            {spenderRow && (
              <View
                testID={getVisualizationRowTestID(getRowLabel(spenderRow))}
                style={[
                  flexbox.directionRow,
                  flexbox.alignCenter,
                  {
                    maxWidth: '100%',
                    minWidth: 0,
                    flexShrink: 1
                  }
                ]}
              >
                <Text
                  fontSize={subtitleTextSize}
                  appearance="secondaryText"
                  numberOfLines={1}
                  style={spacings.mrTy}
                >
                  {getRowLabel(spenderRow)}
                </Text>
                <View
                  style={[
                    flexbox.directionRow,
                    flexbox.alignCenter,
                    {
                      minWidth: 0,
                      flexShrink: 1
                    }
                  ]}
                >
                  {getRowValues(spenderRow).map((value) => renderValue(value, subtitleTextSize))}
                </View>
              </View>
            )}
          </View>
        </View>
        <View
          style={[
            shouldStackSummaryRows ? flexbox.alignEnd : flexbox.directionRow,
            !shouldStackSummaryRows && flexbox.alignCenter,
            flexbox.justifyEnd,
            {
              minWidth: 0,
              flexShrink: 0,
              ...(shouldStackSummaryRows ? { flexDirection: 'column' } : {})
            }
          ]}
        >
          {summaryRows.map((row, index) => (
            <View
              key={`${item.id}-summary-${getRowLabel(row)}-${getRowValues(row)
                .map((value) => value.id)
                .join('-')}`}
              testID={getVisualizationRowTestID(getRowLabel(row))}
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                flexbox.justifyEnd,
                shouldStackSummaryRows && index > 0 && spacings.mtMi,
                !shouldStackSummaryRows && index > 0 && spacings.mlSm,
                {
                  minWidth: 0,
                  maxWidth: shouldStackSummaryRows ? 520 : index === 0 ? 360 : 260
                }
              ]}
            >
              {shouldShowSummaryRowLabel(item, row) &&
                (!hasTokenValue(row) || shouldStackSummaryRows) && (
                  <Text
                    fontSize={Math.max(textSize - 4, 10)}
                    appearance="secondaryText"
                    numberOfLines={1}
                    style={[
                      spacings.mrTy,
                      shouldStackSummaryRows && {
                        flexShrink: 1,
                        maxWidth: 180
                      }
                    ]}
                  >
                    {getRowLabel(row)}
                  </Text>
                )}
              <View
                style={[
                  flexbox.directionRow,
                  flexbox.alignCenter,
                  flexbox.justifyEnd,
                  {
                    minWidth: 0,
                    maxWidth: '100%'
                  }
                ]}
              >
                {getRowInlineValues(row).map((value) => renderValue(value))}
              </View>
            </View>
          ))}
        </View>
      </View>
    )
  }

  return (
    <View style={{ width: '100%' }}>
      {shouldShowDescriptionTitle && (
        <View style={{ width: '100%', paddingVertical: SPACING_TY }}>
          {renderTitleParts(titleTextSize)}
        </View>
      )}
      {detailedRows.map((row) => {
        const actionParts = getDetailedActionParts(row)
        const isFlatCallRow = row.content.type === 'call' && !isNestedCallRow(row)
        const rowKey = `${item.id}-${getRowLabel(row)}-${getRowValues(row)
          .map((value) => value.id)
          .join('-')}`

        const nestedCallVisualization = getNestedCallVisualization(row)
        if (nestedCallVisualization) {
          return (
            <View
              key={rowKey}
              testID={getVisualizationRowTestID(getRowLabel(row))}
              style={{ width: '100%', paddingVertical: SPACING_TY }}
            >
              {!!getRowLabel(row).trim() && (
                <Text
                  fontSize={labelTextSize}
                  weight={labelWeight}
                  appearance="secondaryText"
                  style={spacings.mbTy}
                >
                  {getRowLabel(row)}
                </Text>
              )}
              <View style={{ width: '100%' }}>
                {renderNestedVisualization(nestedCallVisualization, 0)}
              </View>
            </View>
          )
        }

        if (actionParts) {
          return (
            <View
              key={rowKey}
              testID={getVisualizationRowTestID(getRowLabel(row))}
              style={[
                flexbox.directionRow,
                flexbox.justifySpaceBetween,
                flexbox.alignStart,
                {
                  width: '100%',
                  paddingVertical: SPACING_TY,
                  flexWrap: withMobileLayout ? 'nowrap' : 'wrap'
                },
                isFlatCallRow && flatCallRowIndent
              ]}
            >
              <View
                style={{ flex: 1, minWidth: withMobileLayout ? 0 : 160, marginRight: SPACING_SM }}
              >
                <Text
                  fontSize={textSize}
                  weight="semiBold"
                  color={theme.secondaryAccent400}
                  style={{ flexShrink: 1 }}
                >
                  {actionParts.action.content}
                </Text>
                {!!actionParts.recipientValues.length && (
                  <View style={spacings.mtMi}>
                    {renderDetailedValueLine(actionParts.recipientValues, 'start')}
                  </View>
                )}
              </View>
              <View
                style={[
                  flexbox.justifyEnd,
                  flexbox.alignEnd,
                  {
                    flex: 1.6,
                    minWidth: withMobileLayout ? 0 : 160
                  }
                ]}
              >
                {getDetailedValueLines(actionParts.rightValues).map((line) =>
                  renderDetailedValueLine(line)
                )}
              </View>
            </View>
          )
        }

        return (
          <View
            key={rowKey}
            testID={getVisualizationRowTestID(getRowLabel(row))}
            style={[
              flexbox.directionRow,
              flexbox.justifySpaceBetween,
              flexbox.alignStart,
              {
                width: '100%',
                paddingVertical: SPACING_TY,
                flexWrap: withMobileLayout ? 'nowrap' : 'wrap'
              },
              isFlatCallRow && flatCallRowIndent
            ]}
          >
            <Text
              fontSize={labelTextSize}
              weight={labelWeight}
              appearance="secondaryText"
              style={{ flex: 1, minWidth: withMobileLayout ? 0 : 120, marginRight: SPACING_SM }}
            >
              {getRowLabel(row)}
            </Text>
            <View
              style={[
                flexbox.justifyEnd,
                flexbox.alignEnd,
                {
                  flex: 1.6,
                  minWidth: withMobileLayout ? 0 : 160
                }
              ]}
            >
              {getDetailedValueLines(getRowValues(row)).map((line) =>
                renderDetailedValueLine(line)
              )}
            </View>
          </View>
        )
      })}
    </View>
  )
}

export default memo(StructuredVisualization)
