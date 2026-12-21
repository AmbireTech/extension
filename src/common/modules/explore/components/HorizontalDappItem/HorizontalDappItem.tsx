import React, { useCallback } from 'react'
import { View } from 'react-native'

import { Dapp } from '@ambire-common/interfaces/dapp'
import ManifestImage from '@common/components/ManifestImage'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import { getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { openInTab } from '@common/utils/links/links'

export const HORIZONTAL_ITEM_ICON_SIZE = 50
export const HORIZONTAL_ITEM_WIDTH = 50
export const HORIZONTAL_ITEM_GUTTER = 24

type Props = {
  dapp: Dapp
  gutter?: number
  webSnapStyle?: object
  isFirst?: boolean
  isLast?: boolean
}

const HorizontalDappItem = ({
  dapp,
  gutter = HORIZONTAL_ITEM_GUTTER,
  webSnapStyle,
  isFirst,
  isLast
}: Props) => {
  const { theme } = useTheme()
  const isDappIconHidden = useIsDappIconHidden()
  // The initials show in place of a hidden icon, see `useIsDappIconHidden`
  const icon = isDappIconHidden ? '' : dapp.icon || ''
  const navigation = useNavigation()
  const { dispatch: dappsDispatch } = useController('DappsController')

  const [bindAnim, animStyle] = useCustomHover({
    property: 'opacity',
    values: { from: 1, to: 0.75 }
  })

  const handlePress = useCallback(() => {
    dappsDispatch({
      type: 'method',
      params: { method: 'addToRecentDapps', args: [dapp.id] }
    })

    if (isMobile) {
      navigation.navigate(ROUTES.dappWebView, {
        state: { url: dapp.url, name: dapp.name }
      })
    } else {
      void openInTab({ url: dapp.url })
    }
  }, [dapp.id, dapp.url, dapp.name, dappsDispatch, navigation])

  const fallback = useCallback(() => {
    const initials = (dapp.name || '').trim().charAt(0).toUpperCase()
    return (
      <View
        style={[
          flexbox.center,
          {
            width: HORIZONTAL_ITEM_ICON_SIZE,
            height: HORIZONTAL_ITEM_ICON_SIZE,
            borderRadius: getIconTileRadius(HORIZONTAL_ITEM_ICON_SIZE),
            backgroundColor: theme.secondaryBackground
          }
        ]}
      >
        <Text appearance="primaryText" weight="semiBold" fontSize={20}>
          {initials}
        </Text>
      </View>
    )
  }, [dapp.name, theme.secondaryBackground])

  return (
    <AnimatedPressable
      {...bindAnim}
      onPress={handlePress}
      style={[
        animStyle,
        flexbox.alignCenter,
        { width: HORIZONTAL_ITEM_WIDTH, marginRight: gutter, flexShrink: 0 },
        webSnapStyle
      ]}
    >
      <ManifestImage
        uri={icon}
        size={HORIZONTAL_ITEM_ICON_SIZE}
        fallback={fallback}
        containerStyle={{
          borderRadius: getIconTileRadius(HORIZONTAL_ITEM_ICON_SIZE),
          overflow: 'hidden',
          backgroundColor: theme.secondaryBackground
        }}
        iconScale={1}
      />
      <View style={[spacings.mtMi, { width: '100%', height: 16 }]}>
        <View
          style={[
            { position: 'absolute', alignSelf: 'center' },
            isFirst || isLast
              ? { width: '100%' }
              : { width: HORIZONTAL_ITEM_WIDTH + (isWeb ? 24 : 22) }
          ]}
        >
          <Text
            numberOfLines={1}
            fontSize={10}
            weight="medium"
            appearance="primaryText"
            style={[text.center]}
          >
            {dapp.name}
          </Text>
        </View>
      </View>
    </AnimatedPressable>
  )
}

export default React.memo(HorizontalDappItem)
