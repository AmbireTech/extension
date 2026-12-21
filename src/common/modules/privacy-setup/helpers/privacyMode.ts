import {
  areFeatureFlagsEqual,
  defaultFeatureFlags,
  FeatureFlags,
  maxPrivacyFeatureFlags
} from '@ambire-common/consts/featureFlags'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

type PrivacyState = {
  maxPrivacy: boolean
  flags: FeatureFlags
  swapProviderIds: string[]
  disabledSwapProviderIds: string[]
}

/**
 * Works out the privacy mode from what is on. Only max privacy is saved: the default and custom
 * modes are what the settings are. Neither mode looks at the networks: some are off by default,
 * and turning one on under max privacy keeps max privacy on, as only the network's RPC sees it.
 */
export const getPrivacyMode = ({
  maxPrivacy,
  flags,
  swapProviderIds,
  disabledSwapProviderIds
}: PrivacyState): PrivacyMode => {
  if (!maxPrivacy) {
    const isDefault =
      areFeatureFlagsEqual(flags, defaultFeatureFlags) && !disabledSwapProviderIds.length

    return isDefault ? 'default' : 'custom'
  }

  const isMax =
    areFeatureFlagsEqual(flags, maxPrivacyFeatureFlags) &&
    swapProviderIds.every((id) => disabledSwapProviderIds.includes(id))

  return isMax ? 'max' : 'custom'
}
