import { splitByFlaggedAddresses } from './helpers'

const SCAM_ADDRESS = '0x20a9ff01b49cd8967cdd8081c547236eed1d1a4e'
const SCAM_ADDRESS_CHECKSUMMED = '0x20A9Ff01B49cD8967Cdd8081C547236EED1D1a4e'
const SAFE_ADDRESS = '0x77777777789a8bbee6c64381e5e89e501fb0e4c8'

describe('splitByFlaggedAddresses', () => {
  test('separates every flagged address, whatever its casing, and keeps the text the same', () => {
    // 'İ' gets longer in lower case, so it would move the parts after it
    const text = `{"name":"İ","from":"${SAFE_ADDRESS}","to":["${SCAM_ADDRESS}","${SCAM_ADDRESS_CHECKSUMMED}"]}`
    const parts = splitByFlaggedAddresses(text, [SCAM_ADDRESS])

    expect(parts.filter(({ isFlagged }) => isFlagged).map((part) => part.text)).toEqual([
      SCAM_ADDRESS,
      SCAM_ADDRESS_CHECKSUMMED
    ])
    expect(parts.map((part) => part.text).join('')).toBe(text)
  })

  test('keeps a text without flagged addresses in one part', () => {
    const text = `{"to":"${SAFE_ADDRESS}","data":"0x"}`

    expect(splitByFlaggedAddresses(text, [SCAM_ADDRESS])).toEqual([
      { text, offset: 0, isFlagged: false }
    ])
  })

  test('does not flag a longer hex value that starts with a flagged address', () => {
    const hashStartingWithScamAddress = `${SCAM_ADDRESS}${'ab'.repeat(12)}`
    const text = `{"salt":"${hashStartingWithScamAddress}","to":"${SCAM_ADDRESS}"}`
    const parts = splitByFlaggedAddresses(text, [SCAM_ADDRESS])

    expect(parts.filter(({ isFlagged }) => isFlagged)).toEqual([
      { text: SCAM_ADDRESS, offset: text.lastIndexOf(SCAM_ADDRESS), isFlagged: true }
    ])
    expect(parts.map((part) => part.text).join('')).toBe(text)
  })
})
