import { useTranslation } from 'react-i18next'
import { Pressable, StyleProp, View, ViewStyle } from 'react-native'

import { SwapAndBridgeActiveRoute } from '@ambire-common/interfaces/swapAndBridge'
import { getLink } from '@ambire-common/libs/swapAndBridge/swapAndBridge'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { THEME_TYPES } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

const MoreDetails = ({
  activeRoute,
  style
}: {
  activeRoute: SwapAndBridgeActiveRoute
  style?: StyleProp<ViewStyle>
}) => {
  const { t } = useTranslation()
  const { themeType, theme } = useTheme()
  const providerId = activeRoute.route
    ? activeRoute.route.providerId
    : activeRoute.serviceProviderId
  const handleOpenExplorer = async (route: SwapAndBridgeActiveRoute) => {
    await openInTab({ url: getLink(route) })
  }

  if (providerId === 'uniswap') return null

  return (
    <View style={[flexbox.directionRow, flexbox.justifyEnd, style]}>
      <Pressable onPress={() => handleOpenExplorer(activeRoute)}>
        <Text
          fontSize={12}
          weight="medium"
          color={themeType === THEME_TYPES.DARK ? theme.linkText : theme.primaryAccent}
        >
          {t('More details')}
        </Text>
      </Pressable>
    </View>
  )
}

export default MoreDetails
