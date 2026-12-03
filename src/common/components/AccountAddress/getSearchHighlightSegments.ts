import type { AddressSegment } from '@common/components/AccountAddress/AddressSegments'
import type { AddressSearchMatch } from '@common/utils/search'

const ELLIPSIS = '...'

// `part` is the slice of the full address that starts at `partStart`
const splitByMatch = (
  part: string,
  partStart: number,
  shownStart: number,
  match: AddressSearchMatch
): AddressSegment[] => {
  const matchStart = Math.min(Math.max(match.start - partStart, 0), part.length)
  const matchEnd = Math.min(Math.max(match.end - partStart, matchStart), part.length)

  return [
    { start: shownStart, text: part.slice(0, matchStart), isHighlighted: false },
    { start: shownStart + matchStart, text: part.slice(matchStart, matchEnd), isHighlighted: true },
    { start: shownStart + matchEnd, text: part.slice(matchEnd), isHighlighted: false }
  ].filter(({ text }) => !!text)
}

/**
 * Splits an address as shown, full or shortened with `...` in the middle, into the parts to show
 * plain and the part `match` covers. A match the shortening hides is cut to its visible part.
 */
const getSearchHighlightSegments = (
  address: string,
  shownAddress: string,
  match: AddressSearchMatch
): AddressSegment[] => {
  const ellipsisIndex = shownAddress.indexOf(ELLIPSIS)
  if (ellipsisIndex === -1) return splitByMatch(shownAddress, 0, 0, match)

  const head = shownAddress.slice(0, ellipsisIndex)
  const tailShownStart = ellipsisIndex + ELLIPSIS.length
  const tail = shownAddress.slice(tailShownStart)

  return [
    ...splitByMatch(head, 0, 0, match),
    { start: ellipsisIndex, text: ELLIPSIS, isHighlighted: false },
    ...splitByMatch(tail, address.length - tail.length, tailShownStart, match)
  ]
}

export default getSearchHighlightSegments
