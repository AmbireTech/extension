import { defaultFeatureFlags, maxPrivacyFeatureFlags } from '@ambire-common/consts/featureFlags'

import { getPrivacyMode } from './privacyMode'

const SWAP_PROVIDER_IDS = ['lifi', 'socket']

const maxPrivacyState = {
  maxPrivacy: true,
  flags: { ...maxPrivacyFeatureFlags },
  swapProviderIds: SWAP_PROVIDER_IDS,
  disabledSwapProviderIds: [...SWAP_PROVIDER_IDS]
}

const defaultState = {
  maxPrivacy: false,
  flags: { ...defaultFeatureFlags },
  swapProviderIds: SWAP_PROVIDER_IDS,
  disabledSwapProviderIds: []
}

describe('getPrivacyMode', () => {
  describe('with max privacy on', () => {
    it('is max when every feature and every swap provider is off', () => {
      expect(getPrivacyMode(maxPrivacyState)).toBe('max')
    })
    it('stays max when the user turns on networks other than Ethereum', () => {
      // The networks aren't part of the state it works with, so turning one on can't change it
      const stateWithOtherNetworksOn = { ...maxPrivacyState, enabledChainIds: [1n, 10n, 8453n] }

      expect(getPrivacyMode(stateWithOtherNetworksOn)).toBe('max')
    })
    it('is max when there are no swap providers yet', () => {
      expect(
        getPrivacyMode({ ...maxPrivacyState, swapProviderIds: [], disabledSwapProviderIds: [] })
      ).toBe('max')
    })
    it('is custom when a feature is turned back on', () => {
      expect(
        getPrivacyMode({
          ...maxPrivacyState,
          flags: { ...maxPrivacyFeatureFlags, tokenPrices: true }
        })
      ).toBe('custom')
    })
    it('is custom when a swap provider is turned back on', () => {
      expect(
        getPrivacyMode({ ...maxPrivacyState, disabledSwapProviderIds: [SWAP_PROVIDER_IDS[0]!] })
      ).toBe('custom')
    })
    it('is custom with the default features on', () => {
      expect(getPrivacyMode({ ...maxPrivacyState, flags: { ...defaultFeatureFlags } })).toBe(
        'custom'
      )
    })
  })

  describe('with max privacy off', () => {
    it('is default when every feature and swap provider is as it starts', () => {
      expect(getPrivacyMode(defaultState)).toBe('default')
    })
    it('is custom when a feature is turned off', () => {
      expect(
        getPrivacyMode({ ...defaultState, flags: { ...defaultFeatureFlags, gasTank: false } })
      ).toBe('custom')
    })
    it('is custom when a swap provider is turned off', () => {
      expect(getPrivacyMode({ ...defaultState, disabledSwapProviderIds: ['lifi'] })).toBe('custom')
    })
    it('is never max, even with every feature and swap provider off', () => {
      expect(getPrivacyMode({ ...maxPrivacyState, maxPrivacy: false })).toBe('custom')
    })
  })
})
