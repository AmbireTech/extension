import Fuse, { FuseResult } from 'fuse.js'

import { Network } from '@ambire-common/interfaces/network'
import { PortfolioAsset } from '@ambire-common/libs/portfolio/interfaces'

/**
 * Fuse options for the text fields searched next to an address, like a name, a domain or key
 * labels. Matches near the start of a field rank first (typing "vi" ranks "Vitalik" above
 * "MyVitalikWallet"), while the large `distance` still finds matches late in a long field, like
 * several key labels joined together. `distance` is not a string length, it only sets how
 * strongly a late match is penalized. The matches are included so `searchByAddressAndText` can
 * rank a name that starts with the search first.
 */
const TEXT_SEARCH_FUSE_OPTIONS = {
  threshold: 0.3,
  ignoreLocation: false,
  distance: 1000,
  includeMatches: true
}

/** Fuse options for an address book contact's text fields, built as `{ contact, name, domain }` */
const CONTACT_SEARCH_FUSE_OPTIONS = {
  ...TEXT_SEARCH_FUSE_OPTIONS,
  keys: [
    { name: 'name', weight: 0.5 },
    { name: 'domain', weight: 0.3 }
  ]
}

/**
 * Fuse options for the settings search, over the titles, keywords and descriptions of pages and
 * rows. Stricter than the other searches, because a long description fuzzily matches almost any
 * short word.
 */
const SETTINGS_SEARCH_FUSE_OPTIONS = {
  threshold: 0.2,
  ignoreLocation: true,
  keys: [
    { name: 'title', weight: 0.6 },
    { name: 'keywords', weight: 0.25 },
    { name: 'description', weight: 0.15 }
  ]
}

/**
 * How many characters at each end of an address the search looks in. As many as the longest
 * shortened address in the lists shows there, like `0x53289fa7Aa588...89B3EB9352db5C`, so a
 * search finds what the user sees.
 */
const ADDRESS_SEARCH_EDGE_LENGTH = 14
const ADDRESS_PREFIX = '0x'

/** The characters of an address that a search matched, from `start` up to but not including `end` */
type AddressSearchMatch = {
  /** The end of the address the match is near */
  edge: 'start' | 'end'
  /** How many characters are between the match and its end of the address, not counting `0x` */
  distanceFromEdge: number
  start: number
  end: number
}

/**
 * Where the search is within the first or the last `ADDRESS_SEARCH_EDGE_LENGTH` characters of
 * the address, ignoring case. A search longer than that has to reach the start or the end, and
 * one with `0x` has to be at the start. The end wins, since people tell addresses apart by their
 * last characters. Returns null for no match and for a match deeper in the middle.
 */
const getAddressSearchMatch = (address: string, search: string): AddressSearchMatch | null => {
  const query = search.trim().toLowerCase()
  if (!query) return null

  const normalizedAddress = address.toLowerCase()
  const bodyStart = normalizedAddress.startsWith(ADDRESS_PREFIX) ? ADDRESS_PREFIX.length : 0
  const windowLength = Math.max(ADDRESS_SEARCH_EDGE_LENGTH, query.length)

  const endWindowStart = Math.max(normalizedAddress.length - windowLength, bodyStart)
  const indexNearEnd = normalizedAddress.lastIndexOf(query)
  if (indexNearEnd >= endWindowStart) {
    const matchEnd = indexNearEnd + query.length
    return {
      edge: 'end',
      distanceFromEdge: address.length - matchEnd,
      start: indexNearEnd,
      end: matchEnd
    }
  }

  // Searched from the body, so "0" or "x" alone does not match the prefix of every address
  const indexNearStart = query.startsWith(ADDRESS_PREFIX)
    ? normalizedAddress.indexOf(query)
    : normalizedAddress.indexOf(query, bodyStart)
  const matchEnd = indexNearStart + query.length
  if (indexNearStart === -1 || matchEnd > bodyStart + windowLength) return null

  return {
    edge: 'start',
    distanceFromEdge: Math.max(indexNearStart - bodyStart, 0),
    start: indexNearStart,
    end: matchEnd
  }
}

/** Whether the text or one of its words starts with the query, like "Account 7" for "7" */
const hasWordStartingWith = (text: string, query: string) => {
  const normalizedText = text.toLowerCase()

  return (
    normalizedText.startsWith(query) ||
    normalizedText.split(' ').some((word) => word.startsWith(query))
  )
}

/**
 * Searches items by their address and by their text fields. Build `fuse` over the same `items`
 * with `TEXT_SEARCH_FUSE_OPTIONS`, with the text fields only and never the address. The items
 * with a text field or a word in it that starts with the search come first, so a short search
 * like "7" does not bury "Account 7" under addresses. Then the items with a match near the end
 * of the address, then near its start, each closest to the edge first, then the other text
 * matches as Fuse ranks them. An address is never matched fuzzily, because almost any short
 * search fuzzily matches random hex.
 */
const searchByAddressAndText = <T extends { address: string }>({
  items,
  fuse,
  search
}: {
  items: T[]
  fuse: Fuse<T>
  search: string
}): T[] => {
  const query = search.trim()
  if (!query) return items

  const normalizedQuery = query.toLowerCase()
  const textResults = fuse.search(query)
  const startsWithQuery = ({ matches }: FuseResult<T>) =>
    !!matches?.some(({ value }) => !!value && hasWordStartingWith(value, normalizedQuery))
  const wordStartMatches = textResults.filter(startsWithQuery).map(({ item }) => item)
  const wordStartMatchedItems = new Set(wordStartMatches)

  const addressMatches = items.flatMap((item) => {
    if (wordStartMatchedItems.has(item)) return []

    const match = getAddressSearchMatch(item.address, query)
    return match ? [{ item, match }] : []
  })
  const getItemsNear = (edge: AddressSearchMatch['edge']) =>
    addressMatches
      .filter(({ match }) => match.edge === edge)
      .sort((a, b) => a.match.distanceFromEdge - b.match.distanceFromEdge)
      .map(({ item }) => item)

  const addressMatchedItems = new Set(addressMatches.map(({ item }) => item))
  const textMatches = textResults
    .map(({ item }) => item)
    .filter((item) => !wordStartMatchedItems.has(item) && !addressMatchedItems.has(item))

  return [...wordStartMatches, ...getItemsNear('end'), ...getItemsNear('start'), ...textMatches]
}

const searchWithNetworkName = <T extends object>({
  networks,
  items,
  search,
  keys
}: {
  networks: Network[]
  items: T[]
  search: string
  keys: string[]
}) => {
  if (!search) {
    return items
  }

  // Without networks there is no network name to match on, so index the items
  // as they are instead of cloning every one of them just to add an empty field.
  if (!networks.length) {
    const fuse = new Fuse(items, { keys, threshold: 0.3 })

    return fuse.search(search).map(({ item }) => item)
  }

  // Use this map to avoid searching the network name for every token using find
  const networkChainIdToNameMap: { [chainId: string]: string } = {}

  networks.forEach((network) => {
    networkChainIdToNameMap[network.chainId.toString()] = network.name
  })

  const fuse = new Fuse(
    items.map((item) => {
      let networkName = ''

      if (
        'chainId' in item &&
        (typeof item.chainId === 'bigint' ||
          typeof item.chainId === 'string' ||
          typeof item.chainId === 'number')
      ) {
        networkName = networkChainIdToNameMap[item.chainId.toString()] || ''
      }

      return {
        ...item,
        networkName
      }
    }),
    {
      keys: [...keys, 'networkName'],
      threshold: 0.3
    }
  )

  const result = fuse.search(search)

  return result.map(({ item }) => item) as T[]
}

const tokenOrCollectionSearch = <T extends PortfolioAsset>({
  networks,
  assets,
  search,
  searchType = 'token'
}: {
  networks: Network[]
  assets: T[]
  search: string
  searchType?: 'token' | 'collection'
}) => {
  // Don't include network results if searching for tokens
  // Otherwise searching for "ETH" would show all tokens on Ethereum network
  return searchWithNetworkName({
    networks: searchType === 'token' ? [] : networks,
    items: assets,
    search,
    keys: searchType === 'token' ? ['symbol', 'address'] : ['name', 'address']
  })
}

export {
  TEXT_SEARCH_FUSE_OPTIONS,
  CONTACT_SEARCH_FUSE_OPTIONS,
  SETTINGS_SEARCH_FUSE_OPTIONS,
  getAddressSearchMatch,
  searchByAddressAndText,
  tokenOrCollectionSearch,
  searchWithNetworkName
}
export type { AddressSearchMatch }
