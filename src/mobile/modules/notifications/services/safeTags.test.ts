import { getSafeAddressByTag, tagSafes } from './safeTags'

const mockStorage = new Map<string, string>()

jest.mock('./notificationsStorage', () => ({
  __esModule: true,
  default: {
    getString: (key: string) => mockStorage.get(key),
    set: (key: string, value: string) => mockStorage.set(key, value)
  }
}))

const SAFE = '0x0000000000000000000000000000000000000001'
const OTHER_SAFE = '0x0000000000000000000000000000000000000002'

describe('Safe tags', () => {
  beforeEach(() => mockStorage.clear())

  it('gives each Safe on each network its own random tag, and keeps it', () => {
    const [first, onOtherNetwork] = tagSafes([
      { chainId: 1, address: SAFE },
      { chainId: 10, address: SAFE }
    ])
    expect(first!.tag).toMatch(/^[0-9a-f]{32}$/)
    expect(onOtherNetwork!.tag).not.toBe(first!.tag)

    const [again] = tagSafes([{ chainId: 1, address: SAFE }])
    expect(again!.tag).toBe(first!.tag)
  })

  it('finds the Safe of a tag, and forgets the Safes that are gone', () => {
    const [removed, kept] = tagSafes([
      { chainId: 1, address: SAFE },
      { chainId: 1, address: OTHER_SAFE }
    ])
    expect(getSafeAddressByTag(removed!.tag)).toBe(SAFE)

    tagSafes([{ chainId: 1, address: OTHER_SAFE }])
    expect(getSafeAddressByTag(removed!.tag)).toBeNull()
    expect(getSafeAddressByTag(kept!.tag)).toBe(OTHER_SAFE)
  })
})
