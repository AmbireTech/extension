import type { FeatureFlags } from '@ambire-common/consts/featureFlags'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'

/**
 * Builds a selector telling whether the user hasn't opted out of `flag`. True until the
 * controller's state has arrived, matching the controllers in the background that treat a
 * missing flag as enabled. Build it once, outside the component, so the selector is stable.
 */
const createSelectIsFeatureEnabled =
  (flag: keyof FeatureFlags) =>
  (state: AllControllersMappingType['FeatureFlagsController'] | undefined) =>
    state?.flags?.[flag] !== false

/**
 * Builds a selector telling whether the user hasn't opted out of `flag`, false until the
 * controller's state has arrived. For the requests made from the UI, which must not go out before
 * the user's choice is known. Build it once, outside the component, so the selector is stable.
 */
const createSelectIsFeatureKnownEnabled =
  (flag: keyof FeatureFlags) =>
  (state: AllControllersMappingType['FeatureFlagsController'] | undefined) =>
    !!state?.flags && state.flags[flag] !== false

/** Whether the user hasn't opted out of token prices */
export const selectIsTokenPricesEnabled = createSelectIsFeatureEnabled('tokenPrices')

/** Whether the user hasn't opted out of token prices, false until their choice is known */
export const selectIsTokenPricesKnownEnabled = createSelectIsFeatureKnownEnabled('tokenPrices')

/** Whether the user hasn't opted out of the token and DeFi positions auto discovery */
export const selectIsAutoDiscoveryEnabled = createSelectIsFeatureEnabled(
  'tokenAndDefiAutoDiscovery'
)

/** Whether the user hasn't opted out of the Email Vault */
export const selectIsEmailVaultEnabled = createSelectIsFeatureEnabled('emailVault')

/** Whether the user hasn't opted out of the app catalog in Explore */
export const selectIsDappCatalogEnabled = createSelectIsFeatureEnabled('dappCatalog')

/** Whether max privacy is on, with or without the features the user turned back on */
export const selectMaxPrivacy = (state: AllControllersMappingType['FeatureFlagsController']) =>
  state.maxPrivacy

/** Whether the features added in later versions start off for the user (`newFeaturesOff`) */
export const selectNewFeaturesOff = (state: AllControllersMappingType['FeatureFlagsController']) =>
  state.newFeaturesOff
