import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import LockWithTimerIcon from '@common/assets/svg/LockWithTimerIcon'
import ControlOption from '@common/components/ControlOption'
import Select from '@common/components/Select'
import { AUTO_LOCK_OPTIONS } from '@common/constants/autoLock'
import { AUTO_LOCK_TIMES } from '@common/controllers/auto-lock'
import useController from '@common/hooks/useController'
import spacings from '@common/styles/spacings'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const AutoLockDeviceControlOption = () => {
  const { t } = useTranslation()
  const {
    state: { autoLockTime },
    dispatch: autoLockDispatch
  } = useController('AutoLockController')

  const selectedOption = useMemo(() => {
    return AUTO_LOCK_OPTIONS.find((option) => option.value === autoLockTime) || AUTO_LOCK_OPTIONS[0]
  }, [autoLockTime])

  return (
    <ControlOption
      style={spacings.mbTy}
      settingsItemId="autoLock"
      title={t(SETTINGS_ITEMS.autoLock.title)}
      description={t(SETTINGS_ITEMS.autoLock.description)}
      readMoreLink="https://help.ambire.com/en/articles/13714131-locking-the-ambire-wallet-extension"
      renderIcon={<LockWithTimerIcon />}
    >
      <Select
        setValue={(option) => {
          autoLockDispatch({
            type: 'method',
            params: {
              method: 'setAutoLockTime',
              args: [option.value as AUTO_LOCK_TIMES]
            }
          })
        }}
        withSearch={false}
        options={AUTO_LOCK_OPTIONS}
        value={selectedOption}
        containerStyle={{
          width: 132,
          ...spacings.mb0
        }}
        size="sm"
      />
    </ControlOption>
  )
}

export default React.memo(AutoLockDeviceControlOption)
