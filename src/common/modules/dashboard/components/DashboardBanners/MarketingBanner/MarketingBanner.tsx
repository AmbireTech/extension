import React, { useCallback } from 'react'
import { View } from 'react-native'

import { Banner, MarketingBannerTypes } from '@ambire-common/interfaces/banner'
import CloseIcon from '@common/assets/svg/CloseIcon'
import { BANNER_PADDING, BANNER_RADIUS } from '@common/components/Banner/styles'
import IconButton from '@common/components/IconButton'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useMultiHover } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import { getUiType } from '@common/utils/uiType'

const TYPE_EMOJI_MAP: { [key in MarketingBannerTypes]: string } = {
  updates: '💜',
  rewards: '💎',
  new: '📢',
  vote: '✋',
  tips: '💡',
  alert: '🚨'
}

const FALLBACK_EMOJI = '🔥'

interface Props {
  banner: Banner
}

const MarketingBanner: React.FC<Props> = ({ banner }) => {
  const { isPopup } = getUiType()
  const { dispatch: bannerDispatch } = useController('BannerController')
  const { dispatch: surveyDispatch } = useController('SurveyController')
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { text, title, type: bannerType = 'updates', actions, emoji: backendEmoji } = banner
  const emoji = backendEmoji || TYPE_EMOJI_MAP[bannerType as MarketingBannerTypes] || FALLBACK_EMOJI
  const action = actions?.[0]
  const url = action?.actionName === 'open-link' ? action.meta.url : ''
  const isPressable = action?.actionName === 'survey' || !!url
  const size = (banner.text?.length || 0) > 50 ? 'large' : 'normal'
  const emojiSize = isMobile ? 48 : size === 'large' ? 64 : 48
  const { navigate } = useNavigation()

  const [bindAnim, animStyle] = useMultiHover({
    values: [
      {
        property: 'backgroundColor',
        from: theme.secondaryBackground,
        to: theme.tertiaryBackground
      },
      {
        property: 'borderColor',
        from: hexToRgba(theme.neutral100, 0),
        to: theme.neutral100
      }
    ]
  })

  const dismissBanner = useCallback(() => {
    bannerDispatch({
      type: 'method',
      params: {
        method: 'dismissBanner',
        args: [banner.id]
      }
    })
  }, [banner.id, bannerDispatch])

  const handlePress = useCallback(async () => {
    if (action?.actionName === 'survey') {
      surveyDispatch({
        type: 'method',
        params: { method: 'fetchSurvey', args: [action.meta.surveyId, banner.id] }
      })
      navigate(WEB_ROUTES.survey)
      return
    }

    await openInTab({ url, shouldCloseCurrentWindow: isPopup })
  }, [action, banner.id, isPopup, navigate, surveyDispatch, url])

  return (
    <AnimatedPressable
      style={[
        // Spaced like the notification banners, with the close circle concentric in the corner
        { padding: BANNER_PADDING, borderRadius: BANNER_RADIUS, borderWidth: 1 },
        flexbox.directionRow,
        spacings.mbTy,
        animStyle,
        { alignItems: 'center' }
      ]}
      onPress={handlePress}
      disabled={!isPressable}
      {...bindAnim}
    >
      <View
        style={[
          flexbox.center,
          {
            width: emojiSize,
            height: emojiSize
          }
        ]}
      >
        <Text
          style={{
            fontSize: emojiSize * 0.7,
            lineHeight: emojiSize
          }}
        >
          {emoji}
        </Text>
      </View>
      <View style={[spacings.mlSm, flexbox.flex1]}>
        <View style={[flexbox.directionRow, flexbox.justifySpaceBetween]}>
          <Text weight="medium" style={{ flexShrink: 1 }}>
            {title}
          </Text>
          <IconButton
            surface="filled"
            size="small"
            onPress={dismissBanner}
            accessibilityLabel={t('Close')}
            testID="banner-button-reject"
            icon={<CloseIcon color={theme.secondaryText} width={10} height={10} />}
          />
        </View>
        <Text appearance="secondaryText" fontSize={14} style={spacings.mrLg}>
          {text}
        </Text>
      </View>
    </AnimatedPressable>
  )
}

export default MarketingBanner
