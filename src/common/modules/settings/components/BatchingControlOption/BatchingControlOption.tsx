import React, { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import SettingsIcon from '@common/assets/svg/SettingsIcon'
import Button from '@common/components/Button'
import ControlOption from '@common/components/ControlOption'
import { isMobile } from '@common/config/env'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const WEB_BUTTON_STYLE = { width: 80 }
const MOBILE_BUTTON_STYLE = { width: 86, height: 44 }

const BatchingControlOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const {
    state: { isBatchingEnabled, statuses },
    dispatch: providersDispatch
  } = useController('ProvidersController')
  const isLoading = statuses.toggleBatching === 'LOADING'

  const handleToggleBatching = useCallback(() => {
    providersDispatch({
      type: 'method',
      params: { method: 'toggleBatching', args: [] }
    })
  }, [providersDispatch])

  const buttonText = useMemo(() => {
    if (isLoading) {
      return t('Applying...')
    }

    return isBatchingEnabled ? t('Disable') : t('Enable')
  }, [isBatchingEnabled, isLoading, t])

  return (
    <ControlOption
      style={spacings.mbTy}
      settingsItemId="batching"
      title={t(SETTINGS_ITEMS.batching.title)}
      description={
        isBatchingEnabled
          ? t('Disable RPC batching on all networks.')
          : t(SETTINGS_ITEMS.batching.description)
      }
      renderIcon={<SettingsIcon color={theme.primaryText} />}
    >
      <Button
        testID="lock-extension-button"
        size="small"
        hasBottomSpacing={false}
        style={isMobile ? MOBILE_BUTTON_STYLE : WEB_BUTTON_STYLE}
        text={buttonText}
        onPress={handleToggleBatching}
        disabled={isLoading}
      />
    </ControlOption>
  )
}

export default React.memo(BatchingControlOption)
