import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import LockIcon from '@common/assets/svg/LockIcon'
import Button from '@common/components/Button'
import ControlOption from '@common/components/ControlOption'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const selectHasPasswordSecret = (state: AllControllersMappingType['KeystoreController']) =>
  state.hasPasswordSecret

const LockAmbireControlOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { navigate } = useNavigation()
  const { state: hasPasswordSecret } = useController('KeystoreController', selectHasPasswordSecret)
  const { dispatch: mainDispatch } = useController('MainController')

  const handleLockAmbire = useCallback(() => {
    mainDispatch({ type: 'method', params: { method: 'lock', args: [] } })
  }, [mainDispatch])

  const handleGoToDevicePasswordSet = useCallback(() => {
    navigate(WEB_ROUTES.devicePasswordSet)
  }, [navigate])

  return (
    <ControlOption
      style={spacings.mbTy}
      settingsItemId="lockAmbire"
      title={t(SETTINGS_ITEMS.lockAmbire.title)}
      description={
        hasPasswordSecret
          ? t(SETTINGS_ITEMS.lockAmbire.description)
          : t('To lock the Ambire Wallet extension, please create a extension password first.')
      }
      renderIcon={<LockIcon />}
    >
      <Button
        testID="lock-extension-button"
        textStyle={{ fontSize: 12, marginTop: 2 }}
        hasBottomSpacing={false}
        style={{ width: 92, height: 40 }}
        childrenPosition="left"
        text={hasPasswordSecret ? t('Lock') : 'Create'}
        onPress={hasPasswordSecret ? handleLockAmbire : handleGoToDevicePasswordSet}
      >
        <LockIcon width={20} height={20} color={theme.onAccent} style={spacings.mrMi} />
      </Button>
    </ControlOption>
  )
}

export default React.memo(LockAmbireControlOption)
