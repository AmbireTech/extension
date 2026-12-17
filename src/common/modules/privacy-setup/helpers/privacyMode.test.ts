import { defaultFeatureFlags, maxPrivacyFeatureFlags } from '@ambire-common/consts/featureFlags'

import { getMaxPrivacyExceptions, getPrivacyMode } from './privacyMode'

const SWAP_PROVIDER_IDS = ['lifi', 'socket']

const maxPrivacyState = {
  maxPrivacy: true,
  newFeaturesOff: true,
  flags: { ...maxPrivacyFeatureFlags },
  swapProviderIds: SWAP_PROVIDER_IDS,
  disabledSwapProviderIds: [...SWAP_PROVIDER_IDS]
}

const defaultState = {
  maxPrivacy: false,
  newFeaturesOff: false,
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
    it('stays max when a feature is turned back on as an exception', () => {
      expect(
        getPrivacyMode({
          ...maxPrivacyState,
          flags: { ...maxPrivacyFeatureFlags, tokenPrices: true }
        })
      ).toBe('max')
    })
    it('stays max when a swap provider is turned back on as an exception', () => {
      expect(
        getPrivacyMode({ ...maxPrivacyState, disabledSwapProviderIds: [SWAP_PROVIDER_IDS[0]!] })
      ).toBe('max')
    })
    it('stays max with every default feature turned back on', () => {
      expect(getPrivacyMode({ ...maxPrivacyState, flags: { ...defaultFeatureFlags } })).toBe('max')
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
    it('is custom when only the new features are off', () => {
      expect(getPrivacyMode({ ...defaultState, newFeaturesOff: true })).toBe('custom')
    })
    it('is custom after leaving max privacy one option at a time', () => {
      // What leaving max privacy from the Custom tab leaves: everything as it was, max privacy off
      expect(
        getPrivacyMode({
          ...maxPrivacyState,
          maxPrivacy: false,
          flags: { ...maxPrivacyFeatureFlags, tokenPrices: true }
        })
      ).toBe('custom')
    })
    it('is never max, even with every feature and swap provider off', () => {
      expect(getPrivacyMode({ ...maxPrivacyState, maxPrivacy: false })).toBe('custom')
    })
  })
})

describe('getMaxPrivacyExceptions', () => {
  it('has none when every feature and every swap provider is off', () => {
    expect(getMaxPrivacyExceptions(maxPrivacyState)).toEqual({
      flags: [],
      swapProviderIds: [],
      count: 0
    })
  })
  it('lists the features that are on', () => {
    const exceptions = getMaxPrivacyExceptions({
      ...maxPrivacyState,
      flags: { ...maxPrivacyFeatureFlags, tokenPrices: true, safeApi: true }
    })

    expect(exceptions.flags).toEqual(['tokenPrices', 'safeApi'])
    expect(exceptions.count).toBe(2)
  })
  it('counts the swap providers that are on as one', () => {
    const exceptions = getMaxPrivacyExceptions({
      ...maxPrivacyState,
      disabledSwapProviderIds: []
    })

    expect(exceptions.swapProviderIds).toEqual(SWAP_PROVIDER_IDS)
    expect(exceptions.count).toBe(1)
  })
  it('counts a feature and the swap providers together', () => {
    const exceptions = getMaxPrivacyExceptions({
      ...maxPrivacyState,
      flags: { ...maxPrivacyFeatureFlags, gasTank: true, erc4337: true },
      disabledSwapProviderIds: ['socket']
    })

    expect(exceptions).toEqual({
      flags: ['gasTank', 'erc4337'],
      swapProviderIds: ['lifi'],
      count: 3
    })
  })
  it('lists only the features the platform has toggles for, in their order', () => {
    const exceptions = getMaxPrivacyExceptions({
      ...maxPrivacyState,
      flags: { ...maxPrivacyFeatureFlags, emailVault: true, safeApi: true, tokenPrices: true },
      flagNames: ['safeApi', 'tokenPrices']
    })

    expect(exceptions.flags).toEqual(['safeApi', 'tokenPrices'])
    expect(exceptions.count).toBe(2)
  })
  it('has no swap provider when there are none yet', () => {
    expect(
      getMaxPrivacyExceptions({ ...maxPrivacyState, swapProviderIds: [], disabledSwapProviderIds: [] })
        .count
    ).toBe(0)
  })
})
