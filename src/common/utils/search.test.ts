import Fuse from 'fuse.js'

import { searchByAddressAndText, TEXT_SEARCH_FUSE_OPTIONS } from './search'

type Item = { label: string; address: string }

const ENDS_WITH_A9 = { label: 'Savings', address: '0x4819bfb83587c79d31240e867249cb943d2151a9' }
const ENDS_WITH_A9_TOO = { label: 'Trading', address: '0x43d456c6a0ba6e431a917e6d941d9026cee703a9' }
const STARTS_WITH_A9 = { label: 'Cold', address: '0xA9c2588fb7ab4f2ea9e568bed07915f7b344b2a0' }
const A9_IN_THE_MIDDLE = { label: 'Hot', address: '0x6e7ce1993b3b81177a9c3b6053b10109d8b619d6' }
const NAMED_A9 = { label: 'a9 vault', address: '0x1d1c9129fac2e6eb0d31dbc46b9011cb0f1e500b' }
const MAIN = { label: 'Main', address: '0x53289fa7Aa588434DC3e9f584c89B3EB9352db5C' }
const B5C_NEAR_THE_END = { label: 'Spare', address: '0x7700000000000000000000000000000000b5c1a2' }

const ITEMS: Item[] = [
  A9_IN_THE_MIDDLE,
  NAMED_A9,
  STARTS_WITH_A9,
  ENDS_WITH_A9,
  ENDS_WITH_A9_TOO,
  B5C_NEAR_THE_END,
  MAIN
]

const search = (query: string) =>
  searchByAddressAndText({
    items: ITEMS,
    fuse: new Fuse(ITEMS, { ...TEXT_SEARCH_FUSE_OPTIONS, keys: ['label'] }),
    search: query
  }).map(({ label }) => label)

describe('searchByAddressAndText', () => {
  it('ranks names that start with the search, then address endings, then address starts, and drops middle matches', () => {
    expect(search('a9')).toEqual(['a9 vault', 'Savings', 'Trading', 'Cold'])
  })
  it('ranks a default label by its number above the addresses that contain the number', () => {
    const accounts = Array.from({ length: 15 }, (_, index) => ({
      label: `Account ${index + 1}`,
      // Every address ends with a 7, like the addresses that buried "Account 7"
      address: `0x${String(index + 1).padStart(39, '0')}7`
    }))
    const results = searchByAddressAndText({
      items: accounts,
      fuse: new Fuse(accounts, { ...TEXT_SEARCH_FUSE_OPTIONS, keys: ['label'] }),
      search: '7'
    }).map(({ label }) => label)

    expect(results[0]).toBe('Account 7')
  })
  it('finds what a shortened address shows at either end', () => {
    ;[
      '0x532',
      '5328',
      '0x53289fa7aa5884',
      '52db',
      'db5c',
      '9352',
      'EB93',
      '89b3eb9352db5c'
    ].forEach((query) => {
      expect({ query, results: search(query) }).toEqual({ query, results: ['Main'] })
    })
  })
  it('skips the characters past the first and the last 14', () => {
    // `MAIN` shows as 0x53289fa7Aa588...89B3EB9352db5C at most, so these are always hidden
    expect(search('34dc')).toEqual([])
    expect(search('9f58')).toEqual([])
  })
  it('ranks the match closest to the end first', () => {
    // `Spare` comes first in the list, but its "b5c" is 3 characters away from the end
    expect(search('b5c')).toEqual(['Main', 'Spare'])
  })
  it('does not match every address by its 0x prefix alone', () => {
    expect(search('x')).toEqual([])
  })
  it('finds an account by its full address, ignoring case', () => {
    expect(search(ENDS_WITH_A9.address.toUpperCase())).toEqual(['Savings'])
    expect(search(MAIN.address.toLowerCase())).toEqual(['Main'])
  })
  it('never matches an address fuzzily', () => {
    // One character off from the ending of `ENDS_WITH_A9`
    expect(search('51b9')).toEqual([])
  })
})
