/**
 * How the user's privacy is set up, as the privacy setup shows it:
 * - `default` - max privacy is off, and every setting and swap provider is as it starts
 * - `max` - max privacy is on, and no other service is on. It turns on with only Ethereum on,
 *   but the user may turn on other networks and stay in it
 * - `custom` - anything else, e.g. some settings turned back on under max privacy
 */
export type PrivacyMode = 'default' | 'max' | 'custom'
