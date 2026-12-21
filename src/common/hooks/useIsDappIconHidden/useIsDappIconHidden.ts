import useController from '@common/hooks/useController'
import { selectIsDappCatalogEnabled } from '@common/selectors/featureFlags'

/**
 * Whether the icons of the apps the user is on, or that make requests, are left out: while the
 * user has opted out of the app catalog. Such an icon comes from the catalog or from the app's
 * own or other servers, which would see the user's IP address.
 */
const useIsDappIconHidden = () => {
  const { state: isDappCatalogEnabled } = useController(
    'FeatureFlagsController',
    selectIsDappCatalogEnabled
  )

  return !isDappCatalogEnabled
}

export default useIsDappIconHidden
