import React from 'react'

import { NAME_SERVICE_LABELS } from '@ambire-common/services/nameResolvers'
import { Validation } from '@ambire-common/services/validations'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { getTurnedOffNameServiceId } from '@common/hooks/useAddressInput/utils/nameServices'
import useController from '@common/hooks/useController'
import useEnabledNameServices from '@common/hooks/useEnabledNameServices'
import { playHaptic } from '@common/services/haptics'

const FIXABLE_ERROR_IDS = [
  'name_service_turned_off',
  'name_stored_offchain'
] as const satisfies Validation['id'][]

type FixableErrorId = (typeof FIXABLE_ERROR_IDS)[number]

/** Whether the user can fix the error by turning on a setting right from the address field */
export const isFixableErrorId = (id: Validation['id']): id is FixableErrorId =>
  FIXABLE_ERROR_IDS.some((fixableId) => fixableId === id)

interface Props {
  errorId: FixableErrorId
  message: string
  /** What is in the address field now */
  value: string
}

/** The error of an address field with a button that turns on the setting the entered name needs. */
const AddressInputFixNotice = ({ errorId, message, value }: Props) => {
  const { t } = useTranslation()
  const { disabledNameServiceIds, setNameServiceEnabled } = useEnabledNameServices()
  const { dispatch: featureFlagsDispatch } = useController('FeatureFlagsController')
  // The validation is debounced, so it may still be about the previous value
  const turnedOffNameServiceId = getTurnedOffNameServiceId(value, disabledNameServiceIds)

  // Null when the current value has nothing to turn on
  const fixes: Record<FixableErrorId, { text: string; turnOn: () => void } | null> = {
    name_service_turned_off: turnedOffNameServiceId && {
      text: t('{{service}} names are turned off', {
        service: NAME_SERVICE_LABELS[turnedOffNameServiceId]
      }),
      turnOn: () => setNameServiceEnabled(turnedOffNameServiceId, true)
    },
    name_stored_offchain: {
      text: t(message),
      turnOn: () =>
        featureFlagsDispatch({
          type: 'method',
          params: { method: 'setFeatureFlag', args: ['domainsCcipRead', true] }
        })
    }
  }
  const fix = fixes[errorId]

  const handleTurnOn = () => {
    playHaptic('selection')
    fix?.turnOn()
  }

  return (
    <Text type="caption" appearance="errorText">
      {fix?.text ?? t(message)}
      {!!fix && (
        <>
          {' '}
          <Text
            type="caption"
            weight="medium"
            underline
            onPress={handleTurnOn}
            testID="address-input-turn-on-button"
          >
            {t('Turn on')}
          </Text>
        </>
      )}
    </Text>
  )
}

export default React.memo(AddressInputFixNotice)
