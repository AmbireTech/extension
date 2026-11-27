import React from 'react'

import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import spacings from '@common/styles/spacings'

interface Props {
  title: string
  description: string
  isOn: boolean
  onToggle: () => void
  disabled?: boolean
}

const DISABLED_STYLE = { ...spacings.mbTy, opacity: 0.3 }

const NotificationToggleOption = ({ title, description, isOn, onToggle, disabled }: Props) => (
  <ControlOption
    title={title}
    description={description}
    forceDescriptionOnMobile
    style={disabled ? DISABLED_STYLE : spacings.mbTy}
  >
    <FatToggle isOn={isOn} onToggle={onToggle} disabled={disabled} trackStyle={spacings.mr0} />
  </ControlOption>
)

export default React.memo(NotificationToggleOption)
