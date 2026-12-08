const AMBIRE_HOST = 'ambire.com'

/**
 * The path prefix of the links that open the app and start a WalletConnect pairing (see the
 * `pathPrefix` in AndroidManifest.xml), so a notification never opens one
 */
const WALLET_CONNECT_PATH_PREFIX = '/wc'

const isAmbireHost = (hostname: string) => {
  const host = hostname.toLowerCase()

  return host === AMBIRE_HOST || host.endsWith(`.${AMBIRE_HOST}`)
}

/** Android matches the decoded path, so `/%77c` opens the app just like `/wc` does */
const getDecodedPath = (pathname: string): string | null => {
  try {
    return decodeURIComponent(pathname).toLowerCase()
  } catch (error) {
    console.warn('Notifications: a link with an unreadable path was ignored', error)
    return null
  }
}

/**
 * The link a notification may open: an https page on ambire.com or one of its subdomains,
 * other than the WalletConnect pairing links. Returns the link as parsed, so the phone opens
 * exactly the address that was checked. Null for any other link.
 */
export const getOpenableNotificationUrl = (url: unknown): string | null => {
  if (typeof url !== 'string') return null

  let parsedUrl: URL
  try {
    parsedUrl = new URL(url)
  } catch (error) {
    console.warn('Notifications: an unreadable link was ignored', error)
    return null
  }

  if (parsedUrl.protocol !== 'https:') return null
  if (parsedUrl.username || parsedUrl.password) return null
  if (!isAmbireHost(parsedUrl.hostname)) return null

  const decodedPath = getDecodedPath(parsedUrl.pathname)
  if (decodedPath === null || decodedPath.startsWith(WALLET_CONNECT_PATH_PREFIX)) return null

  return parsedUrl.href
}
