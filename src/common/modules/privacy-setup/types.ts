/**
 * How the user's privacy is set up, as the privacy setup shows it:
 * - `default` - max privacy is off, and every setting and swap provider is as it starts
 * - `max` - max privacy is on. It turns on with only Ethereum and no other service on, but the
 *   user may turn on other networks, and other services as exceptions, and stay in it
 * - `custom` - anything else, e.g. the privacy changed one option at a time
 */
export type PrivacyMode = 'default' | 'max' | 'custom'
