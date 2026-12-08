import { getOpenableNotificationUrl } from './notificationLinks'

describe('getOpenableNotificationUrl', () => {
  it('opens https pages on ambire.com and its subdomains', () => {
    expect(getOpenableNotificationUrl('https://ambire.com/blog/new-version')).toBe(
      'https://ambire.com/blog/new-version'
    )
    expect(getOpenableNotificationUrl('https://www.ambire.com/rewards?ref=push')).toBe(
      'https://www.ambire.com/rewards?ref=push'
    )
    expect(getOpenableNotificationUrl('https://AMBIRE.com/')).toBe('https://ambire.com/')
  })

  it('ignores other sites, including lookalikes of ambire.com', () => {
    expect(getOpenableNotificationUrl('https://example.com/')).toBeNull()
    expect(getOpenableNotificationUrl('https://ambire.com.example.com/')).toBeNull()
    expect(getOpenableNotificationUrl('https://notambire.com/')).toBeNull()
    expect(getOpenableNotificationUrl('https://ambіre.com/')).toBeNull() // Cyrillic "і"
    expect(getOpenableNotificationUrl('https://ambire.com@example.com/')).toBeNull()
  })

  it('ignores links that are not https or carry a user name', () => {
    expect(getOpenableNotificationUrl('http://ambire.com/')).toBeNull()
    expect(getOpenableNotificationUrl('ambire://wc?uri=x')).toBeNull()
    expect(getOpenableNotificationUrl('javascript:alert(1)')).toBeNull()
    expect(getOpenableNotificationUrl('https://user:pass@ambire.com/')).toBeNull()
  })

  it('ignores the links that start a WalletConnect pairing, however their path is written', () => {
    expect(getOpenableNotificationUrl('https://ambire.com/wc?uri=wc%3Aabc%402')).toBeNull()
    expect(getOpenableNotificationUrl('https://ambire.com/wc')).toBeNull()
    expect(getOpenableNotificationUrl('https://ambire.com/%77c?uri=x')).toBeNull()
    expect(getOpenableNotificationUrl('https://ambire.com/WC?uri=x')).toBeNull()
    expect(getOpenableNotificationUrl('https://www.ambire.com/wc?uri=x')).toBeNull()
  })

  it('opens the link as parsed, so the phone opens the address that was checked', () => {
    // A backslash is a path separator in the parsed link, but other parsers read
    // "example.com" as the host
    expect(getOpenableNotificationUrl('https://ambire.com\\@example.com/')).toBe(
      'https://ambire.com/@example.com/'
    )
  })

  it('ignores values that are not readable links', () => {
    expect(getOpenableNotificationUrl(undefined)).toBeNull()
    expect(getOpenableNotificationUrl(42)).toBeNull()
    expect(getOpenableNotificationUrl('not a link')).toBeNull()
    expect(getOpenableNotificationUrl('https://ambire.com/%E0%A4%A')).toBeNull()
  })
})
