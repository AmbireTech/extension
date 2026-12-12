import React, { FC } from 'react'

import { MevProtectionService } from '@ambire-common/libs/mevProtection/mevProtection'
import FlashbotsLogo from '@common/assets/svg/FlashbotsLogo'
import MevBlockerLogo from '@common/assets/svg/MevBlockerLogo'

type IconProps = { size: number }

const FlashbotsIcon: FC<IconProps> = ({ size }) => <FlashbotsLogo height={size} />

const MevBlockerIcon: FC<IconProps> = ({ size }) => <MevBlockerLogo height={size} />

const SERVICE_ICONS: Record<MevProtectionService['id'], FC<IconProps>> = {
  flashbots: FlashbotsIcon,
  mevBlocker: MevBlockerIcon
}

type Props = {
  serviceId: MevProtectionService['id']
  size?: number
}

/** The icon of a preset MEV protection service, e.g. next to its name */
const MevProtectionServiceIcon = ({ serviceId, size = 18 }: Props) => {
  const Icon = SERVICE_ICONS[serviceId]

  return <Icon size={size} />
}

export default React.memo(MevProtectionServiceIcon)
