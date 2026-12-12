import { useMemo } from 'react'

import useController from '@common/hooks/useController'
import { getPrivacyMode } from '@common/modules/privacy-setup/helpers/privacyMode'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'
import { selectMaxPrivacy } from '@common/selectors/featureFlags'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectFlags = (state: AllControllersMappingType['FeatureFlagsController']) => state.flags
const selectSwapProviders = (state: AllControllersMappingType['SwapAndBridgeController']) =>
  state.swapProviders
const selectDisabledSwapProviderIds = (
  state: AllControllersMappingType['SwapAndBridgeController']
) => state.disabledSwapProviderIds
const selectEnabledNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.networks

/** The privacy mode the privacy setup shows, from max privacy and what is on now */
const usePrivacyMode = (): PrivacyMode => {
  const { state: maxPrivacy } = useController('FeatureFlagsController', selectMaxPrivacy)
  const { state: flags } = useController('FeatureFlagsController', selectFlags)
  const { state: swapProviders } = useController('SwapAndBridgeController', selectSwapProviders)
  const { state: disabledSwapProviderIds } = useController(
    'SwapAndBridgeController',
    selectDisabledSwapProviderIds
  )
  const { state: enabledNetworks } = useController('NetworksController', selectEnabledNetworks)

  return useMemo(
    () =>
      getPrivacyMode({
        maxPrivacy: !!maxPrivacy,
        flags,
        swapProviderIds: (swapProviders ?? []).map(({ id }) => id),
        disabledSwapProviderIds: disabledSwapProviderIds ?? [],
        enabledChainIds: (enabledNetworks ?? []).map(({ chainId }) => chainId)
      }),
    [disabledSwapProviderIds, enabledNetworks, flags, maxPrivacy, swapProviders]
  )
}

export default usePrivacyMode
