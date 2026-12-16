import React, { FC, useCallback, useMemo } from 'react'
import { View, ViewStyle } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import PrivacyIcon from '@common/assets/svg/PrivacyIcon'
import Button from '@common/components/Button'
import { useTranslation } from '@common/config/localization'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'

type Props = {
  style?: ViewStyle
}

/**
 * Opens the privacy setup from Get Started, and shows which privacy mode is on once it isn't the
 * default. An outlined button, so it reads as one without competing with creating an account.
 */
const SetUpPrivacyButton: FC<Props> = ({ style }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { navigate } = useNavigation()
  const privacyMode = usePrivacyMode()

  const label = useMemo(() => {
    const labels = {
      default: t('Set up privacy first'),
      max: t('Max privacy on'),
      custom: t('Custom privacy on')
    }

    return labels[privacyMode]
  }, [privacyMode, t])

  const openPrivacySetup = useCallback(() => navigate(ROUTES.privacySetup), [navigate])

  return (
    <Button
      type="outline"
      size="small"
      text={label}
      onPress={openPrivacySetup}
      hasBottomSpacing={false}
      childrenPosition="left"
      style={style}
      testID="set-up-privacy-btn"
    >
      <View style={spacings.mrTy}>
        {privacyMode === 'default' ? (
          <PrivacyIcon width={18} height={18} color={theme.iconPrimary} />
        ) : (
          <CheckCircleFilledIcon width={18} height={18} />
        )}
      </View>
    </Button>
  )
}

export default React.memo(SetUpPrivacyButton)
