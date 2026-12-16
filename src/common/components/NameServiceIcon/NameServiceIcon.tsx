import React, { FC } from 'react'
import { ColorValue } from 'react-native'

import { NameServiceId } from '@ambire-common/services/nameResolvers'
import EnsIcon from '@common/assets/svg/EnsIcon'
import GnsIcon from '@common/assets/svg/GnsIcon'
import NamoshiIcon from '@common/assets/svg/NamoshiIcon'
import WnsIcon from '@common/assets/svg/WnsIcon'

interface IconProps {
  width: number
  height: number
  color?: ColorValue
}

const NAME_SERVICE_ICONS: Record<NameServiceId, FC<IconProps>> = {
  ens: (props) => <EnsIcon {...props} />,
  namoshi: (props) => <NamoshiIcon {...props} isActive />,
  gns: (props) => <GnsIcon {...props} isActive />,
  wns: (props) => <WnsIcon {...props} isActive />
}

interface Props {
  id: NameServiceId
  size?: number
  /** Each icon has its own color when this is not set. */
  color?: ColorValue
}

/** The logo of a name service. */
const NameServiceIcon = ({ id, size = 24, color }: Props) => {
  const Icon = NAME_SERVICE_ICONS[id]

  return <Icon width={size} height={size} color={color} />
}

export default React.memo(NameServiceIcon)
