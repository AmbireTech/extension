import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'
import { Image, View } from 'react-native'
import { SvgUri } from 'react-native-svg'

import DappsIcon from '@common/assets/svg/DappsIcon'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import useResponsiveActionWindow from '@common/hooks/useResponsiveActionWindow'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import getStyles from './styles'

interface Props {
  name?: string
  icon?: string
  intentText: string
}

const RequestingDappInfo: FC<Props> = ({ name, icon, intentText }) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getStyles)
  const { responsiveSizeMultiplier } = useResponsiveActionWindow()
  // Left out, not replaced with the fallback, so it doesn't look like it failed to load
  const isDappIconHidden = useIsDappIconHidden()
  const iconSize = 48 * responsiveSizeMultiplier

  const renderIcon = () => {
    if (!icon) {
      return (
        <View
          style={{
            ...styles.fallbackIcon,
            ...spacings.pvMi,
            ...spacings.phMi,
            width: iconSize,
            height: iconSize,
            ...flexbox.center
          }}
        >
          <DappsIcon style={{ width: iconSize, height: iconSize }} />
        </View>
      )
    }

    if (isMobile && icon.toLowerCase().endsWith('.svg')) {
      return <SvgUri uri={icon} width={iconSize} height={iconSize} />
    }

    return (
      <Image
        source={{ uri: icon }}
        style={{ ...styles.image, width: iconSize, height: iconSize }}
        resizeMode="contain"
      />
    )
  }

  return (
    <View style={[isWeb && flexbox.directionRow, isMobile && flexbox.alignCenter]}>
      {!isDappIconHidden && renderIcon()}
      <View
        style={[
          isWeb && flexbox.flex1,
          isWeb && !isDappIconHidden && spacings.mlSm,
          isMobile && !isDappIconHidden && spacings.mtTy
        ]}
      >
        <Text
          fontSize={16 * responsiveSizeMultiplier}
          appearance="secondaryText"
          weight="semiBold"
          style={isMobile && text.center}
        >
          {name || t('The App')}
        </Text>
        <Text
          fontSize={14 * responsiveSizeMultiplier}
          appearance="secondaryText"
          style={isMobile && text.center}
        >
          {intentText}
        </Text>
      </View>
    </View>
  )
}

export default React.memo(RequestingDappInfo)
