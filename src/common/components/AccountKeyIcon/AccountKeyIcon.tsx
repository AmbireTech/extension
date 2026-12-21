import React from 'react'
import { ColorValue } from 'react-native'

import { Key } from '@ambire-common/interfaces/keystore'
import AmbireIceBadgeIcon from '@common/assets/svg/AmbireIceBadgeIcon'
import GridPlusBadgeIcon from '@common/assets/svg/GridPlusBadgeIcon'
import LedgerBadgeIcon from '@common/assets/svg/LedgerBadgeIcon'
import NfcIcon from '@common/assets/svg/NfcIcon'
import NoKeysIcon from '@common/assets/svg/NoKeysIcon'
import OneKeyBadgeIcon from '@common/assets/svg/OneKeyBadgeIcon'
import PQ1BadgeIcon from '@common/assets/svg/PQ1BadgeIcon'
import QrBadgeIcon from '@common/assets/svg/QrBadgeIcon'
import SafeLogo, { SAFE_ICON_INLINE_SCALE } from '@common/assets/svg/SafeLogo'
import SingleKeyIcon from '@common/assets/svg/SingleKeyIcon'
import TrezorBadgeIcon from '@common/assets/svg/TrezorBadgeIcon'

export type KeyType = Key['type'] | 'none' | 'safe'

const AccountKeyIcon = ({
  type,
  color,
  iconSize = 16
}: {
  type: KeyType
  color?: string | ColorValue
  iconSize?: number
}) => {
  const props = {
    color,
    width: iconSize,
    height: iconSize
  }

  if (type === 'lattice') return <GridPlusBadgeIcon {...props} />
  if (type === 'trezor') return <TrezorBadgeIcon {...props} />
  if (type === 'ambire') return <AmbireIceBadgeIcon {...props} />
  if (type === 'onekey') return <OneKeyBadgeIcon {...props} />
  if (type === 'ledger') return <LedgerBadgeIcon {...props} />
  if (type === 'none') return <NoKeysIcon {...props} />
  if (type === 'safe') {
    const safeIconSize = iconSize * SAFE_ICON_INLINE_SCALE

    return <SafeLogo width={safeIconSize} height={safeIconSize} />
  }
  if (type === 'qr') return <QrBadgeIcon {...props} />
  if (type === 'nfc') return <NfcIcon {...props} />
  if (type === 'pq1') return <PQ1BadgeIcon {...props} />

  return <SingleKeyIcon {...props} />
}

export default React.memo(AccountKeyIcon)
