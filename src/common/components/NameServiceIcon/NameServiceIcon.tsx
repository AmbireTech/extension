import React, { FC } from 'react'
import { ColorValue } from 'react-native'

import { NameServiceId } from '@ambire-common/services/nameResolvers'
import EnsLogo from '@common/assets/svg/EnsLogo'
import GnsLogo from '@common/assets/svg/GnsLogo'
import NamoshiLogo from '@common/assets/svg/NamoshiLogo'
import WnsLogo from '@common/assets/svg/WnsLogo'

interface IconProps {
  width: number
  height: number
  color?: ColorValue
}

const NAME_SERVICE_ICONS: Record<NameServiceId, FC<IconProps>> = {
  ens: (props) => <EnsLogo {...props} />,
  namoshi: (props) => <NamoshiLogo {...props} isActive />,
  gns: (props) => <GnsLogo {...props} isActive />,
  wns: (props) => <WnsLogo {...props} isActive />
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
