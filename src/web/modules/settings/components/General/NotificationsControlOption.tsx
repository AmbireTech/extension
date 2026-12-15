import React, { useCallback } from 'react'

import BellIcon from '@common/assets/svg/BellIcon'
import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import spacings from '@common/styles/spacings'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectAreNotificationsEnabled = (state: AllControllersMappingType['WalletStateController']) =>
  state.areNotificationsEnabled

const NotificationsControlOption = () => {
  const { t } = useTranslation()
  const { state: areNotificationsEnabled, dispatch: walletStateDispatch } = useController(
    'WalletStateController',
    selectAreNotificationsEnabled
  )

  const toggle = useCallback(
    (isOn: boolean) => {
      walletStateDispatch({
        type: 'method',
        params: { method: 'setAreNotificationsEnabled', args: [isOn] }
      })
    },
    [walletStateDispatch]
  )

  return (
    <ControlOption
      style={spacings.mbTy}
      settingsItemId="browserNotifications"
      title={t(SETTINGS_ITEMS.browserNotifications.title)}
      description={t(SETTINGS_ITEMS.browserNotifications.description)}
      renderIcon={<BellIcon />}
    >
      <FatToggle
        isOn={areNotificationsEnabled}
        onToggle={toggle}
        testID="notifications-setting-toggle"
      />
    </ControlOption>
  )
}

export default React.memo(NotificationsControlOption)
