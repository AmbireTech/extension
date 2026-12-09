import { useMemo } from 'react'

import { NAME_SERVICE_IDS, NAME_SERVICE_LABELS } from '@ambire-common/services/nameResolvers'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectDisabledNameServiceIds = (state: AllControllersMappingType['DomainsController']) =>
  state.disabledNameServiceIds

/**
 * Labels of the name services the user has not turned off, in display order, and the matching
 * label for an address field (e.g. "Address / ENS / WNS", or just "Address" when all are off).
 */
const useEnabledNameServices = () => {
  const { t } = useTranslation()
  const { state: disabledNameServiceIds } = useController(
    'DomainsController',
    selectDisabledNameServiceIds
  )

  const enabledNameServiceLabels = useMemo(
    () =>
      NAME_SERVICE_IDS.filter((id) => !disabledNameServiceIds?.includes(id)).map(
        (id) => NAME_SERVICE_LABELS[id]
      ),
    [disabledNameServiceIds]
  )

  const addressInputLabel = useMemo(() => {
    if (!enabledNameServiceLabels.length) return t('Address')

    return t('Address / {{services}}', { services: enabledNameServiceLabels.join(' / ') })
  }, [enabledNameServiceLabels, t])

  return { enabledNameServiceLabels, addressInputLabel }
}

export default useEnabledNameServices
