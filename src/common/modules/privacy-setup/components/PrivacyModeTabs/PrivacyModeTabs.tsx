import React, { FC, useMemo } from 'react'
import { ViewStyle } from 'react-native'

import CheckIcon2 from '@common/assets/svg/CheckIcon2'
import MultistateToggleButton from '@common/components/MultistateToggleButton'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import usePrivacyMode, {
  useMaxPrivacyExceptions
} from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'

const PRIVACY_MODES: PrivacyMode[] = ['default', 'max', 'custom']

type Props = {
  selectedTab: PrivacyMode
  onTabChange: (tab: PrivacyMode) => void
  style?: ViewStyle
}

/**
 * Switches the privacy setup between the default, max privacy and custom modes. The tab of the
 * mode in use has a check, as the open tab can be another one, and max privacy the number of its
 * exceptions.
 */
const PrivacyModeTabs: FC<Props> = ({ selectedTab, onTabChange, style }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const privacyMode = usePrivacyMode()
  const { count: exceptionCount } = useMaxPrivacyExceptions()
  const shownExceptionCount = privacyMode === 'max' ? exceptionCount : 0

  const states = useMemo(() => {
    const labels: Record<PrivacyMode, string> = {
      default: t('Default'),
      max: t('Max privacy'),
      custom: t('Custom')
    }

    return PRIVACY_MODES.map((mode) => ({
      text: labels[mode],
      callback: () => onTabChange(mode),
      testID: `privacy-mode-tab-${mode}`,
      icon:
        mode === privacyMode ? (
          <CheckIcon2
            width={14}
            height={14}
            style={spacings.mrMi}
            testID={`privacy-mode-in-use-${mode}`}
          />
        ) : undefined,
      accessory:
        mode === 'max' && shownExceptionCount ? (
          <Text
            fontSize={11}
            weight="medium"
            style={[
              spacings.mlMi,
              spacings.phMi,
              common.borderRadiusPrimary,
              { backgroundColor: theme.tertiaryBackground }
            ]}
            testID="privacy-mode-exception-count"
          >
            {shownExceptionCount}
          </Text>
        ) : undefined
    }))
  }, [onTabChange, privacyMode, shownExceptionCount, t, theme.tertiaryBackground])

  return (
    <MultistateToggleButton
      states={states}
      activeIndex={PRIVACY_MODES.indexOf(selectedTab)}
      style={style}
    />
  )
}

export default React.memo(PrivacyModeTabs)
