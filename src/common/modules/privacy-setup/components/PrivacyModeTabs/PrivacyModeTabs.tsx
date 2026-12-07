import React, { FC, useMemo } from 'react'
import { ViewStyle } from 'react-native'

import MultistateToggleButton from '@common/components/MultistateToggleButton'
import { useTranslation } from '@common/config/localization'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

const PRIVACY_MODES: PrivacyMode[] = ['default', 'max', 'custom']

type Props = {
  selectedTab: PrivacyMode
  onTabChange: (tab: PrivacyMode) => void
  style?: ViewStyle
}

/** Switches the privacy setup between the default, max privacy and custom modes */
const PrivacyModeTabs: FC<Props> = ({ selectedTab, onTabChange, style }) => {
  const { t } = useTranslation()

  const states = useMemo(() => {
    const labels: Record<PrivacyMode, string> = {
      default: t('Default'),
      max: t('Max privacy'),
      custom: t('Custom')
    }

    return PRIVACY_MODES.map((mode) => ({
      text: labels[mode],
      callback: () => onTabChange(mode),
      testID: `privacy-mode-tab-${mode}`
    }))
  }, [onTabChange, t])

  return (
    <MultistateToggleButton
      states={states}
      activeIndex={PRIVACY_MODES.indexOf(selectedTab)}
      style={style}
    />
  )
}

export default React.memo(PrivacyModeTabs)
