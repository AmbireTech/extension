import {
  areFeatureFlagsEqual,
  defaultFeatureFlags,
  FEATURE_FLAG_NAMES,
  FeatureFlags,
  maxPrivacyFeatureFlags
} from '@ambire-common/consts/featureFlags'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

type PrivacyState = {
  maxPrivacy: boolean
  newFeaturesOff: boolean
  flags: FeatureFlags
  swapProviderIds: string[]
  disabledSwapProviderIds: string[]
}

/** What the user turned back on while max privacy stays on */
export type MaxPrivacyExceptions = {
  flags: (keyof FeatureFlags)[]
  swapProviderIds: string[]
  /** The swap providers count as one, as they are one option of the privacy setup */
  count: number
}

/**
 * Works out the privacy mode from what is on. Max privacy is saved, and stays on with the
 * features the user turns back on as exceptions. The default and custom modes are what the
 * settings are. Neither looks at the networks: some are off by default, and turning one on under
 * max privacy keeps max privacy on, as only the network's RPC sees it.
 */
export const getPrivacyMode = ({
  maxPrivacy,
  newFeaturesOff,
  flags,
  disabledSwapProviderIds
}: PrivacyState): PrivacyMode => {
  if (maxPrivacy) return 'max'

  const isDefault =
    areFeatureFlagsEqual(flags, defaultFeatureFlags) &&
    !disabledSwapProviderIds.length &&
    !newFeaturesOff

  return isDefault ? 'default' : 'custom'
}

/**
 * The features and swap providers that are on, though max privacy turns them off. They are the
 * exceptions while max privacy is on. `flagNames` limits the features to the ones the user can
 * turn on and off on the platform, in their order: a feature without a toggle isn't one to list.
 */
export const getMaxPrivacyExceptions = ({
  flags,
  swapProviderIds,
  disabledSwapProviderIds,
  flagNames = FEATURE_FLAG_NAMES
}: Pick<PrivacyState, 'flags' | 'swapProviderIds' | 'disabledSwapProviderIds'> & {
  flagNames?: (keyof FeatureFlags)[]
}): MaxPrivacyExceptions => {
  const exceptionFlags = flagNames.filter(
    (flag) => flags[flag] !== maxPrivacyFeatureFlags[flag]
  )
  const enabledSwapProviderIds = swapProviderIds.filter(
    (id) => !disabledSwapProviderIds.includes(id)
  )

  return {
    flags: exceptionFlags,
    swapProviderIds: enabledSwapProviderIds,
    count: exceptionFlags.length + (enabledSwapProviderIds.length ? 1 : 0)
  }
}
