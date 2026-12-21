import React, { FC, useCallback, useMemo } from 'react'
import { ViewStyle } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import PrivacyIcon from '@common/assets/svg/PrivacyIcon'
import Button from '@common/components/Button'
import { useTranslation } from '@common/config/localization'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'

type Props = {
  style?: ViewStyle
}

// A 44 pill that holds a 20 icon, with less room on the icon's side so the pill looks even
const PILL_STYLE: ViewStyle = {
  height: 44,
  borderRadius: getPillRadius(44),
  ...spacings.plSm,
  ...spacings.pr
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
      type="secondary"
      size="small"
      text={label}
      onPress={openPrivacySetup}
      hasBottomSpacing={false}
      childrenPosition="left"
      style={[PILL_STYLE, style]}
      testID="set-up-privacy-btn"
    >
      {privacyMode === 'default' ? (
        <PrivacyIcon width={20} height={20} color={theme.iconPrimary} />
      ) : (
        <CheckCircleFilledIcon width={20} height={20} />
      )}
    </Button>
  )
}

export default React.memo(SetUpPrivacyButton)
