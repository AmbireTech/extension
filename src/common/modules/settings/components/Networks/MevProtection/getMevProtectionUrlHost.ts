/**
 * The host of an MEV protection URL, to show which address is set up. Only the host is shown,
 * as the rest of a personal URL may carry the user's own settings, e.g. their refund address
 */
const getMevProtectionUrlHost = (url: string): string => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export default getMevProtectionUrlHost
