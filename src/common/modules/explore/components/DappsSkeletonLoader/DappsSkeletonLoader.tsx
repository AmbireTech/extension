import React from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import FailedToConnectIcon from '@common/assets/svg/FailedToConnectIcon'
import Button from '@common/components/Button'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectIsReady = (state: AllControllersMappingType['DappsController']) => state.isReady
const selectIsReadyToDisplayDapps = (state: AllControllersMappingType['DappsController']) =>
  state.isReadyToDisplayDapps

const DappsSkeletonLoader = () => {
  const { state: isReady, dispatch: dappsDispatch } = useController(
    'DappsController',
    selectIsReady
  )
  const { state: isReadyToDisplayDapps } = useController(
    'DappsController',
    selectIsReadyToDisplayDapps
  )
  const { theme } = useTheme()
  const { t } = useTranslation()

  // `isReadyToDisplayDapps` starts out true and only drops while a fetch is in flight,
  // so on its own it would report an uninitialized controller as a failed fetch. The
  // catalog is initialized after the portfolio on mobile, which makes that window real.
  const isLoading = !isReady || !isReadyToDisplayDapps

  return (
    <View style={[flexbox.flex1, spacings.phSm, spacings.pvSm]}>
      {isLoading ? (
        <>
          <SkeletonLoader
            width="100%"
            height={40}
            borderRadius={getPillRadius(40)}
            style={spacings.mbTy}
          />
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              flexbox.justifySpaceBetween,
              spacings.mb
            ]}
          >
            <SkeletonLoader width="27%" height={32} borderRadius={getPillRadius(32)} />
            <SkeletonLoader width="32%" height={32} borderRadius={getPillRadius(32)} />
            <SkeletonLoader width="15%" height={32} borderRadius={getPillRadius(32)} />
            <SkeletonLoader width="18%" height={32} borderRadius={getPillRadius(32)} />
          </View>
          <SkeletonLoader
            width="100%"
            height={75}
            borderRadius={BORDER_RADIUS_CARD}
            style={spacings.mbTy}
          />
          <SkeletonLoader
            width="100%"
            height={75}
            borderRadius={BORDER_RADIUS_CARD}
            style={spacings.mbTy}
          />
          <SkeletonLoader
            width="100%"
            height={75}
            borderRadius={BORDER_RADIUS_CARD}
            style={spacings.mbTy}
          />
          <SkeletonLoader
            width="100%"
            height={75}
            borderRadius={BORDER_RADIUS_CARD}
            style={spacings.mbTy}
          />
          <SkeletonLoader
            width="100%"
            height={75}
            borderRadius={BORDER_RADIUS_CARD}
            style={spacings.mbTy}
          />
        </>
      ) : (
        <View style={[flexbox.flex1, flexbox.justifyCenter]}>
          <View
            style={[
              spacings.pv,
              spacings.ph,
              flexbox.alignCenter,
              { backgroundColor: theme.secondaryBackground, borderRadius: BORDER_RADIUS_CARD }
            ]}
          >
            <FailedToConnectIcon style={spacings.mbLg} />
            <Text fontSize={16} weight="semiBold" style={text.center}>
              {t('Failed to fetch the app list.')}
            </Text>
            <Text fontSize={14} appearance="secondaryText" style={[text.center, spacings.mbLg]}>
              {t('Check your connection and try again.')}
            </Text>
            <Button
              text={t('Try again')}
              type="warning"
              onPress={() => {
                dappsDispatch({
                  type: 'method',
                  params: { method: 'fetchAndUpdateDapps', args: [] }
                })
              }}
              size="small"
              style={{ height: 40 }}
              hasBottomSpacing={false}
            />
          </View>
        </View>
      )}
    </View>
  )
}

export default React.memo(DappsSkeletonLoader)
