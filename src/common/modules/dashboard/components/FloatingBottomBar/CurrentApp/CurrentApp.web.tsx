import React from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import DappIcon from '@common/modules/explore/components/DappIcon'
import ManageCurrentlyConnectedAppWeb from '@common/modules/explore/components/ManageApp/ManageCurrentlyConnectedApp.web'
import { TEXT_TYPES } from '@common/components/Text'
import { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const CurrentApp = () => {
  const { theme } = useTheme()
  const { t } = useTranslation()
  const { currentDapp, isLoadingCurrentDapp } = useController('DappsController')
  const isBlacklisted = currentDapp?.blacklisted === 'BLACKLISTED'

  if (!currentDapp) return null

  return (
    // The opacity change is done to prevent layout shifting when disconnecting an app
    <View style={{ opacity: isLoadingCurrentDapp ? 0.4 : 1 }}>
      <ManageCurrentlyConnectedAppWeb
        dapp={currentDapp}
        buttonProps={{
          style: {
            width: 40,
            height: 40,
            // See-through grey, so the circle shows on the glass in both themes until the bar is redesigned
            backgroundColor: !isBlacklisted ? theme.fill : theme.errorBackground,
            borderRadius: 20,
            ...flexbox.center,
            ...(isBlacklisted && !currentDapp.isConnected ? ({ cursor: 'default' } as any) : {})
          },
          dataSet: isBlacklisted
            ? createGlobalTooltipDataSet({
                id: 'blacklisted-app-tooltip',
                content: t('Blacklisted app!'),
                delayShow: 200,
                border: `1px solid ${theme.errorDecorative as string}`,
                style: {
                  fontSize: TEXT_TYPES.caption.fontSize,
                  backgroundColor: theme.errorBackground as string,
                  padding: SPACING_TY,
                  color: theme.errorDecorative as string
                }
              })
            : {}
        }}
      >
        <DappIcon dapp={currentDapp} isDashboard />
      </ManageCurrentlyConnectedAppWeb>
    </View>
  )
}

export default CurrentApp
