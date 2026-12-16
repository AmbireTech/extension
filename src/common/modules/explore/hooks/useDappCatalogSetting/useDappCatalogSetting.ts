import { useCallback } from 'react'

import useController from '@common/hooks/useController'
import { selectIsDappCatalogEnabled } from '@common/selectors/featureFlags'

/**
 * Whether the user allows the app catalog in Explore ("App catalog in Explore" in the privacy
 * settings), and a way to turn it back on. Turning it on brings the catalog right away, see the
 * `dappCatalog` listener in the DappsController.
 */
const useDappCatalogSetting = () => {
  const { state: isDappCatalogEnabled, dispatch: featureFlagsDispatch } = useController(
    'FeatureFlagsController',
    selectIsDappCatalogEnabled
  )

  const enableDappCatalog = useCallback(() => {
    featureFlagsDispatch({
      type: 'method',
      params: { method: 'setFeatureFlag', args: ['dappCatalog', true] }
    })
  }, [featureFlagsDispatch])

  return { isDappCatalogEnabled, enableDappCatalog }
}

export default useDappCatalogSetting
