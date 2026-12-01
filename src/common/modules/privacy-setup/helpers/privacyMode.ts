import {
  areFeatureFlagsEqual,
  defaultFeatureFlags,
  FeatureFlags,
  maxPrivacyFeatureFlags
} from '@ambire-common/consts/featureFlags'
import { ETHEREUM_CHAIN_ID } from '@ambire-common/consts/networks'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

type PrivacyState = {
  maxPrivacy: boolean
  flags: FeatureFlags
  swapProviderIds: string[]
  disabledSwapProviderIds: string[]
  enabledChainIds: bigint[]
}

/**
 * Works out the privacy mode from what is on. Only max privacy is saved: the default and custom
 * modes are what the settings are. The default doesn't look at the networks, as some are off by
 * default.
 */
export const getPrivacyMode = ({
  maxPrivacy,
  flags,
  swapProviderIds,
  disabledSwapProviderIds,
  enabledChainIds
}: PrivacyState): PrivacyMode => {
  if (!maxPrivacy) {
    const isDefault =
      areFeatureFlagsEqual(flags, defaultFeatureFlags) && !disabledSwapProviderIds.length

    return isDefault ? 'default' : 'custom'
  }

  const isMax =
    areFeatureFlagsEqual(flags, maxPrivacyFeatureFlags) &&
    swapProviderIds.every((id) => disabledSwapProviderIds.includes(id)) &&
    enabledChainIds.every((chainId) => chainId === ETHEREUM_CHAIN_ID)

  return isMax ? 'max' : 'custom'
}
