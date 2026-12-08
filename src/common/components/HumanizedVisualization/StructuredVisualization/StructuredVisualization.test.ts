import type {
  HumanizerRow,
  HumanizerStructuredVisualization,
  HumanizerVisualization
} from '@ambire-common/libs/humanizer/interfaces'
import { zeroAddress } from 'viem'
import {
  getAction,
  getAddressVisualization,
  getLabel,
  getRowLabel,
  getRowValues,
  getStructuredVisualization,
  getToken
} from '../../../../ambire-common/src/libs/humanizer/utils'

import {
  getDetailedRows,
  getVisibleRows,
  getVisibleRowsExcludingIntentFields,
  hasNativeValueRow,
  shouldUseDetailedLayout,
  shouldShowSummaryRowLabel
} from './helpers'

// `path` defaults to the label since these fixtures don't care about real field paths.
const row = (label: string, value: HumanizerVisualization, path = label): HumanizerRow => ({
  content: { type: 'single', label, value },
  path
})

// An embedded call, kept as the flat run of parts a legacy humanizer module produced for it.
const callRow = (parts: HumanizerVisualization[]): HumanizerRow => ({
  content: { type: 'call', call: getStructuredVisualization(parts) }
})

// Builds a fixture matching the current `HumanizerStructuredVisualization` shape. `intent` is the
// plain action (or pass `intentParts` to simulate an interpolated one); `fields` is every row.
const buildVisualization = (
  intent: string,
  fields: HumanizerRow[],
  {
    excludedFieldPaths = [],
    intentParts
  }: { excludedFieldPaths?: string[]; intentParts?: HumanizerVisualization[] } = {}
): HumanizerStructuredVisualization => ({
  id: 1,
  intent: intentParts ?? [getAction(intent)],
  excludedFieldPaths,
  fields
})

describe('getDetailedRows', () => {
  test('shows all Morpho Bundler3 Multicall actions in execution order', () => {
    const baseUsdc = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
    const baseCbBtc = '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf'
    const owner = '0xd8293ad21678c6f09da139b4b62d38e514a03b78'
    const visualization = buildVisualization('Bundler3 Multicall', [
      callRow([
        getAction('Transfer'),
        getToken(baseUsdc, 2n),
        getLabel('To'),
        getAddressVisualization(owner)
      ]),
      callRow([getAction('Supply'), getToken(baseCbBtc, 3200n)]),
      callRow([getAction('Borrow'), getToken(baseUsdc, 100000n)]),
      callRow([
        getAction('Transfer'),
        getToken(baseCbBtc, 1n),
        getLabel('To'),
        getAddressVisualization(owner)
      ])
    ])

    const detailedRows = getDetailedRows(visualization)

    expect(
      detailedRows.map((r) => getRowValues(r).find((value) => value.type === 'action')?.content)
    ).toEqual(['Transfer', 'Supply', 'Borrow', 'Transfer'])
    expect(shouldUseDetailedLayout(visualization)).toBe(true)
  })

  test('keeps a simple token action in the compact summary layout', () => {
    const visualization = buildVisualization('Send', [
      row('Amount', getToken('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', 300000n))
    ])

    expect(shouldUseDetailedLayout(visualization)).toBe(false)
  })
})

describe('getVisibleRows', () => {
  test('hides zero-address beneficiary rows', () => {
    const visualization = buildVisualization('Swap', [
      row('Amount to Send', getToken('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', 300000n)),
      row('Beneficiary', getAddressVisualization(zeroAddress))
    ])

    expect(getVisibleRows(visualization).map(getRowLabel)).toEqual(['Amount to Send'])
  })

  test('keeps nonzero beneficiary rows', () => {
    const beneficiary = '0xd8293ad21678c6f09da139b4b62d38e514a03b78'
    const visualization = buildVisualization('Swap', [
      row('Beneficiary', getAddressVisualization(beneficiary))
    ])

    expect(getVisibleRows(visualization).map(getRowLabel)).toEqual(['Beneficiary'])
  })
})

describe('getVisibleRowsExcludingIntentFields', () => {
  test('returns no rows when every field path is already shown in the interpolated intent', () => {
    const token = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
    const recipient = '0xd8293ad21678c6f09da139b4b62d38e514a03b78'
    const amount = getToken(token, 300000n)
    const recipientAddress = getAddressVisualization(recipient)
    // Simulates what `formatToVisualizations` produces once every field is consumed by the
    // interpolated intent: `fields` still holds everything, but both paths are excluded.
    const visualization = buildVisualization(
      'Send',
      [row('Amount', amount, 'amount'), row('Recipient', recipientAddress, 'recipient')],
      {
        excludedFieldPaths: ['amount', 'recipient'],
        intentParts: [getAction('Send'), amount, getLabel('to'), recipientAddress]
      }
    )

    expect(getVisibleRowsExcludingIntentFields(visualization)).toEqual([])
  })
})

describe('shouldShowSummaryRowLabel', () => {
  test('hides a summary row label when it matches the intent', () => {
    const safe = '0x714fd3db837e72bd49b8eda02b8f4d53dfdde5ce'
    const visualization = buildVisualization('Reject currently queued transaction', [
      row('Reject currently queued transaction', getAddressVisualization(safe)),
      row('Gas token', getAddressVisualization(safe))
    ])

    expect(shouldShowSummaryRowLabel(visualization, visualization.fields[0]!)).toBe(false)
    expect(shouldShowSummaryRowLabel(visualization, visualization.fields[1]!)).toBe(true)
  })
})

describe('hasNativeValueRow', () => {
  const getApprovalVisualization = (nativeValue: bigint): HumanizerStructuredVisualization =>
    buildVisualization('Approve', [
      row('Amount', getToken('0xdac17f958d2ee523a2206206994597c13d831ec7', 1n)),
      row('Send', getToken(zeroAddress, nativeValue))
    ])

  test('detects a nonzero native Send row', () => {
    expect(hasNativeValueRow(getApprovalVisualization(1n))).toBe(true)
  })

  test('ignores a zero-value native Send row', () => {
    expect(hasNativeValueRow(getApprovalVisualization(0n))).toBe(false)
  })
})
