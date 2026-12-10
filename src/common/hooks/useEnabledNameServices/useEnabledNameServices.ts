import { useCallback, useMemo } from 'react'

import {
  NAME_SERVICE_IDS,
  NAME_SERVICE_LABELS,
  NameServiceId
} from '@ambire-common/services/nameResolvers'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectDisabledNameServiceIds = (state: AllControllersMappingType['DomainsController']) =>
  state.disabledNameServiceIds

/**
 * The name services the user has turned off, the labels of the ones still on (in display order),
 * the matching label for an address field (e.g. "Address / ENS / WNS", or just "Address" when all
 * are off) and a way to turn a service on or off.
 */
const useEnabledNameServices = () => {
  const { t } = useTranslation()
  const { state: disabledNameServiceIds, dispatch: domainsDispatch } = useController(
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

  const setNameServiceEnabled = useCallback(
    (id: NameServiceId, isEnabled: boolean) => {
      domainsDispatch({
        type: 'method',
        params: { method: 'setNameServiceEnabled', args: [id, isEnabled] }
      })
    },
    [domainsDispatch]
  )

  return {
    disabledNameServiceIds,
    enabledNameServiceLabels,
    addressInputLabel,
    setNameServiceEnabled
  }
}

export default useEnabledNameServices
