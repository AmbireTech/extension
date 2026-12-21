import React, { FC, useMemo } from 'react'
import { ViewStyle } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import MultistateToggleButton from '@common/components/MultistateToggleButton'
import { useTranslation } from '@common/config/localization'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'
import spacings from '@common/styles/spacings'

const PRIVACY_MODES: PrivacyMode[] = ['default', 'max', 'custom']

type Props = {
  selectedTab: PrivacyMode
  onTabChange: (tab: PrivacyMode) => void
  style?: ViewStyle
}

/**
 * Switches the privacy setup between the default, max privacy and custom modes. The tab of the
 * mode in use has a check, as the open tab can be another one.
 */
const PrivacyModeTabs: FC<Props> = ({ selectedTab, onTabChange, style }) => {
  const { t } = useTranslation()
  const privacyMode = usePrivacyMode()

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
          <CheckCircleFilledIcon
            width={14}
            height={14}
            style={spacings.mrMi}
            testID={`privacy-mode-in-use-${mode}`}
          />
        ) : undefined
    }))
  }, [onTabChange, privacyMode, t])

  return (
    <MultistateToggleButton
      states={states}
      activeIndex={PRIVACY_MODES.indexOf(selectedTab)}
      style={style}
    />
  )
}

export default React.memo(PrivacyModeTabs)
