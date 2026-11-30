import shortenAddress from '@ambire-common/utils/shortenAddress'
import { getAddressSearchMatch } from '@common/utils/search'

import getSearchHighlightSegments from './getSearchHighlightSegments'

const ADDRESS = '0x4819bfb83587c79d31240e867249cb943d2151a9'

const getHighlightedParts = (shownAddress: string, search: string) => {
  const match = getAddressSearchMatch(ADDRESS, search)
  if (!match) throw new Error(`"${search}" does not match ${ADDRESS}`)

  const segments = getSearchHighlightSegments(ADDRESS, shownAddress, match)
  expect(segments.map(({ text }) => text).join('')).toBe(shownAddress)

  return segments.filter(({ isHighlighted }) => isHighlighted).map(({ text }) => text)
}

describe('getSearchHighlightSegments', () => {
  it('highlights a match on either side of a shortened address', () => {
    const shownAddress = shortenAddress(ADDRESS, 13)
    expect(shownAddress).toBe('0x481...51a9')
    expect(getHighlightedParts(shownAddress, '1a9')).toEqual(['1a9'])
    expect(getHighlightedParts(shownAddress, '48')).toEqual(['48'])
    expect(getHighlightedParts(shownAddress, '0x48')).toEqual(['0x48'])
  })
  it('cuts a match the shortening hides to its visible part', () => {
    expect(getHighlightedParts('0x481...51a9', 'd2151a9')).toEqual(['51a9'])
    expect(getHighlightedParts('0x481...51a9', '2151')).toEqual(['51'])
    expect(getHighlightedParts('0x481...51a9', ADDRESS)).toEqual(['0x481', '51a9'])
  })
  it('highlights the match in a full address', () => {
    expect(getHighlightedParts(ADDRESS, '51A9')).toEqual(['51a9'])
  })
})
