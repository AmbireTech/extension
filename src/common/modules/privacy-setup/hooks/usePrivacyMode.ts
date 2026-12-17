import { useMemo } from 'react'

import useController from '@common/hooks/useController'
import {
  getMaxPrivacyExceptions,
  getPrivacyMode,
  MaxPrivacyExceptions
} from '@common/modules/privacy-setup/helpers/privacyMode'
import { PRIVACY_OPTION_FLAGS } from '@common/modules/privacy-setup/helpers/privacyOptions'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'
import { selectMaxPrivacy, selectNewFeaturesOff } from '@common/selectors/featureFlags'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectFlags = (state: AllControllersMappingType['FeatureFlagsController']) => state.flags
const selectSwapProviders = (state: AllControllersMappingType['SwapAndBridgeController']) =>
  state.swapProviders
const selectDisabledSwapProviderIds = (
  state: AllControllersMappingType['SwapAndBridgeController']
) => state.disabledSwapProviderIds

/** The features and swap providers that are on now, as the privacy setup reads them */
const usePrivacyOptions = () => {
  const { state: flags } = useController('FeatureFlagsController', selectFlags)
  const { state: swapProviders } = useController('SwapAndBridgeController', selectSwapProviders)
  const { state: disabledSwapProviderIds } = useController(
    'SwapAndBridgeController',
    selectDisabledSwapProviderIds
  )

  const swapProviderIds = useMemo(
    () => (swapProviders ?? []).map(({ id }) => id),
    [swapProviders]
  )

  return { flags, swapProviderIds, disabledSwapProviderIds: disabledSwapProviderIds ?? [] }
}

/** The privacy mode the privacy setup shows, from max privacy and what is on now */
const usePrivacyMode = (): PrivacyMode => {
  const { state: maxPrivacy } = useController('FeatureFlagsController', selectMaxPrivacy)
  const { state: newFeaturesOff } = useController('FeatureFlagsController', selectNewFeaturesOff)
  const { flags, swapProviderIds, disabledSwapProviderIds } = usePrivacyOptions()

  return useMemo(
    () =>
      getPrivacyMode({
        maxPrivacy: !!maxPrivacy,
        newFeaturesOff: !!newFeaturesOff,
        flags,
        swapProviderIds,
        disabledSwapProviderIds
      }),
    [disabledSwapProviderIds, flags, maxPrivacy, newFeaturesOff, swapProviderIds]
  )
}

/**
 * What the user turned back on, though max privacy turns it off. Only what they can turn off again
 * on this platform, so the count matches the list (e.g. mobile has no Email Vault, which can still
 * come on with the settings synced from the extension)
 */
export const useMaxPrivacyExceptions = (): MaxPrivacyExceptions => {
  const { flags, swapProviderIds, disabledSwapProviderIds } = usePrivacyOptions()

  return useMemo(
    () =>
      getMaxPrivacyExceptions({
        flags,
        swapProviderIds,
        disabledSwapProviderIds,
        flagNames: PRIVACY_OPTION_FLAGS
      }),
    [disabledSwapProviderIds, flags, swapProviderIds]
  )
}

export default usePrivacyMode
