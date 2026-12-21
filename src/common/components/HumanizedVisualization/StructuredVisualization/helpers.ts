import type {
  HumanizerRow,
  HumanizerStructuredVisualization,
  HumanizerVisualization
} from '@ambire-common/libs/humanizer/interfaces'
import { getRowCall, getRowLabel, getRowValues } from '@ambire-common/libs/humanizer/utils'
import { zeroAddress } from 'viem'

import type { TextType } from '@common/components/Text'

// The plain-text form of the rendered intent (e.g. "Swap"), for label
// comparisons/heuristics/non-rich surfaces. The leading part is an `action` for
// the plain form and for any interpolated intent that starts with literal text,
// which covers the templates seen in practice - but a template that opens with a
// placeholder ("{amount} swapped for...") leads with a token/address part
// instead, and there is no text to read, so callers must handle `undefined`.
export const getIntentText = (item: HumanizerStructuredVisualization) => item.intent[0]?.content

/** A visualization without intent parts and rows has nothing to show, so a fallback is needed */
export const hasVisualizationContent = (item?: HumanizerStructuredVisualization) =>
  !!item && (!!item.intent.length || !!item.fields.length)

/** Keeps the visualization text compact in layouts shared by mobile and the side panel. */
export const MOBILE_VISUALIZATION_TEXT_TYPE: TextType = 'body'

/** The type one step bigger than the text of a visualization, for its title */
export const getTitleTextType = (textType: TextType): TextType => {
  if (textType === 'caption') return 'body'
  if (textType === 'body') return 'rowTitle'
  if (textType === 'rowTitle') return 'heading'

  return textType
}

/**
 * Test ID of a humanized row, built from its label in kebab case, such as `visualization-row-spender`.
 * The e2e tests build the same ID in their selectors, so change both together.
 */
export const getVisualizationRowTestID = (label: string) =>
  `visualization-row-${label.trim().toLowerCase().split(' ').filter(Boolean).join('-')}`

/**
 * Test ID of a humanized address, with the full address in lower case, such as `visualization-address-0xabc...`.
 * The e2e tests build the same ID in their selectors, so change both together.
 */
export const getVisualizationAddressTestID = (address: string) =>
  `visualization-address-${address.toLowerCase()}`

const labelIncludes = (label: string, needles: string[]) => {
  const normalizedLabel = label.trim().toLowerCase()

  return needles.some((needle) => normalizedLabel.includes(needle))
}

const isSpenderRow = (row: HumanizerRow) => {
  const label = getRowLabel(row).trim().toLowerCase()

  return (
    ['spender', 'recipient', 'receiver', 'operator'].some((needle) => label.includes(needle)) ||
    label === 'to'
  )
}

const isExpirationRow = (row: HumanizerRow) =>
  labelIncludes(getRowLabel(row), ['expires', 'expiration', 'deadline', 'valid', 'until'])

const isZeroAddressBeneficiaryRow = (row: HumanizerRow) =>
  labelIncludes(getRowLabel(row), ['beneficiary']) &&
  getRowValues(row).some(
    (value) => value.type === 'address' && value.address?.toLowerCase() === zeroAddress
  )

// Every field, regardless of what's already shown inline in the intent - for
// heuristics (spender/recipient detection, swap pairing, layout complexity,
// nested-call structure) that need full context.
export const getVisibleRows = (item: HumanizerStructuredVisualization) =>
  item.fields.filter((row) => !isZeroAddressBeneficiaryRow(row))

// The rows to actually render below the intent: `fields` minus whatever the
// intent already shows inline (`excludedFieldPaths`).
export const getVisibleRowsExcludingIntentFields = (item: HumanizerStructuredVisualization) => {
  const excludedPaths = new Set(item.excludedFieldPaths)
  return getVisibleRows(item).filter((row) => !excludedPaths.has(row.path ?? ''))
}

/** A row's values for a single-line layout, where a `break` has nothing to separate. */
export const getRowInlineValues = (row: HumanizerRow) =>
  getRowValues(row).filter((value) => value.type !== 'break')

export const hasTokenValue = (row: HumanizerRow) =>
  getRowValues(row).some((value) => value.type === 'token')

export const hasNativeValueRow = (item: HumanizerStructuredVisualization) =>
  getVisibleRows(item).some(
    (row) =>
      getRowLabel(row).trim().toLowerCase() === 'send' &&
      getRowValues(row).some(
        (value) =>
          value.type === 'token' && value.address.toLowerCase() === zeroAddress && value.value > 0n
      )
  )

const isOutgoingTokenRow = (row: HumanizerRow) =>
  labelIncludes(getRowLabel(row), [
    'send',
    'spend',
    'pay',
    'sell',
    'input',
    'amount in',
    'amount to send'
  ])

const isIncomingTokenRow = (row: HumanizerRow) =>
  labelIncludes(getRowLabel(row), [
    'receive',
    'get',
    'buy',
    'output',
    'amount out',
    'minimum to receive',
    'receive minimum'
  ])

const isSwapLikeTitle = (title?: string) =>
  labelIncludes(title || '', ['swap', 'exchange', 'trade', 'bridge'])

// A `call` row is a whole embedded call, which is what made the old descriptor-authored "Action"/
// "Call" labels worth the detailed layout - the row type now says so directly. Labels are still
// matched for descriptors that name an ordinary field this way.
const isComplexActionRow = (row: HumanizerRow) =>
  row.content.type === 'call' ||
  labelIncludes(getRowLabel(row), ['action', 'call', 'operation', 'method'])

const isActionValue = (value: HumanizerVisualization) => value.type === 'action' && !!value.content

/**
 * The visualization of the embedded call of a `call` row, when it has rows of its own and so is
 * shown as a nested block. A call that is only a line of parts is shown inline, as its row values.
 */
export const getNestedCallVisualization = (
  row: HumanizerRow
): HumanizerStructuredVisualization | undefined => {
  const call = getRowCall(row)

  return call?.fields.length ? call : undefined
}

export const isNestedCallRow = (row: HumanizerRow) => !!getNestedCallVisualization(row)

export const getDetailedRows = (item: HumanizerStructuredVisualization) => getVisibleRows(item)

const isToLabelValue = (value: HumanizerVisualization) =>
  value.type === 'label' && value.content?.trim().toLowerCase() === 'to'

export const getDetailedActionParts = (row: HumanizerRow) => {
  const action = getRowValues(row).find(isActionValue)
  if (!action) return null

  const recipientLabelIndex = getRowValues(row).findIndex(
    (value, valueIndex, values) =>
      isToLabelValue(value) && values[valueIndex + 1]?.type === 'address'
  )
  const recipientValues =
    recipientLabelIndex >= 0
      ? getRowValues(row).slice(recipientLabelIndex, recipientLabelIndex + 2)
      : []
  const rightValues = getRowValues(row).filter(
    (value, valueIndex) =>
      value.id !== action.id &&
      valueIndex !== recipientLabelIndex &&
      valueIndex !== recipientLabelIndex + 1
  )

  return {
    action,
    recipientValues,
    rightValues
  }
}

// A `break` is where the humanizer module that produced these parts wanted the line to end, so it
// closes the current line and is not rendered itself. Empty lines are dropped, so a leading or
// doubled break adds no blank row.
export const getDetailedValueLines = (values: HumanizerVisualization[]) =>
  values
    .reduce<HumanizerVisualization[][]>(
      (lines, value, valueIndex, allValues) => {
        const lastLine = lines[lines.length - 1]
        if (!lastLine) return [[value]]

        if (value.type === 'break') {
          lines.push([])
          return lines
        }

        const shouldStartRecipientLine =
          isToLabelValue(value) &&
          allValues[valueIndex + 1]?.type === 'address' &&
          lastLine.length > 0

        if (shouldStartRecipientLine) {
          lines.push([value])
          return lines
        }

        lastLine.push(value)
        return lines
      },
      [[]]
    )
    .filter((line) => line.length)

export const getSpenderRow = (item: HumanizerStructuredVisualization) =>
  getVisibleRows(item).find((row) => isSpenderRow(row))

export const shouldShowSpenderRowInSummary = (item: HumanizerStructuredVisualization) =>
  !isSwapLikeTitle(getIntentText(item))

const getSwapSummaryRows = (item: HumanizerStructuredVisualization) => {
  const tokenRows = getVisibleRows(item).filter((row) => hasTokenValue(row))
  if (tokenRows.length < 2) return null

  const outgoingRow = tokenRows.find((row) => isOutgoingTokenRow(row))
  const incomingRow = tokenRows.find((row) => isIncomingTokenRow(row))
  const hasDirectionalPair = !!outgoingRow && !!incomingRow && outgoingRow !== incomingRow

  if (!hasDirectionalPair && !isSwapLikeTitle(getIntentText(item))) return null

  if (hasDirectionalPair) return [outgoingRow, incomingRow]

  return tokenRows.slice(0, 2)
}

export const getSummaryRows = (item: HumanizerStructuredVisualization) => {
  const swapRows = getSwapSummaryRows(item)
  if (swapRows) return swapRows

  const visibleRows = getVisibleRows(item)
  const amountRow = visibleRows.find((row) => hasTokenValue(row))
  if (amountRow) return [amountRow]

  return visibleRows.filter((row) => !isSpenderRow(row) && !isExpirationRow(row)).slice(0, 2)
}

export const shouldShowSummaryRowLabel = (
  item: HumanizerStructuredVisualization,
  row: HumanizerRow
) => {
  const rowLabel = getRowLabel(row).trim()
  if (!rowLabel) return false

  return rowLabel !== getIntentText(item)?.trim()
}

export const shouldUseDetailedLayout = (item: HumanizerStructuredVisualization) => {
  if (labelIncludes(getIntentText(item) || '', ['multicall', 'batch', 'bundle'])) return true
  if (getVisibleRows(item).some(isNestedCallRow)) return true

  const summaryRows = getSummaryRows(item)
  if (summaryRows.some(hasTokenValue)) return false

  const complexActionRows = summaryRows.filter(isComplexActionRow)

  return summaryRows.length > 1 && complexActionRows.length > 1
}
