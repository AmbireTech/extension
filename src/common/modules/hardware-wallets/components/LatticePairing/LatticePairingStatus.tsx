import React from 'react'
import { View } from 'react-native'

import Alert from '@common/components/Alert'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { LATTICE_REQUEST_TIMEOUT_MS } from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const SMALL_SPINNER_STYLE = { width: 20, height: 20 }
const REQUEST_TIMEOUT_SECONDS = LATTICE_REQUEST_TIMEOUT_MS / 1000

type Props = {
  error: string | null
  /** Whether a form waits for the Lattice1 to answer */
  isWaitingForLattice: boolean
}

/**
 * The error of the last pairing action, or the progress while a form waits for the Lattice1.
 * Shown above the forms, not under a field, as none of the errors is about what was typed: the
 * Lattice1 is locked, can't be reached, etc. A Lattice1 that can't be reached takes until the
 * timeout to fail, which the progress tells.
 */
const LatticePairingStatus = ({ error, isWaitingForLattice }: Props) => {
  const { t } = useTranslation()

  if (error) return <Alert type="error" size="sm" title={t(error)} style={spacings.mbXl} />
  if (!isWaitingForLattice) return null

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbXl]}>
      <Spinner style={SMALL_SPINNER_STYLE} />
      <Text fontSize={14} appearance="secondaryText" style={[spacings.mlSm, flexbox.flex1]}>
        {t('Connecting to your Lattice1. This can take up to {{seconds}} seconds.', {
          seconds: REQUEST_TIMEOUT_SECONDS
        })}
      </Text>
    </View>
  )
}

export default React.memo(LatticePairingStatus)
