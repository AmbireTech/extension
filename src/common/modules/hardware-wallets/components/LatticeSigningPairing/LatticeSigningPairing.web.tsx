import React, { useCallback } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import useController from '@common/hooks/useController'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import text from '@common/styles/utils/text'
import { LatticePairingSteps } from '@web/modules/hardware-wallet/components/LatticePairing'

import type { LatticeSigningPairingProps } from './LatticeSigningPairing'

const selectIsWaitingForSigningPairing = (state: AllControllersMappingType['LatticeController']) =>
  state.isWaitingForSigningPairing

const LatticeSigningPairing = ({ keyType, children }: LatticeSigningPairingProps) => {
  const { t } = useTranslation()
  const { state: isWaitingForSigningPairing, dispatch } = useController(
    'LatticeController',
    selectIsWaitingForSigningPairing
  )

  const cancelSigning = useCallback(
    () => dispatch({ type: 'method', params: { method: 'cancelSigningPairing', args: [] } }),
    [dispatch]
  )

  if (keyType !== 'lattice' || !isWaitingForSigningPairing) return <>{children}</>

  return (
    <View style={common.fullWidth}>
      <Text fontSize={16} weight="medium" style={[text.center, spacings.mbXl]}>
        {t('Connect your Lattice1 to Ambire to sign.')}
      </Text>
      {/* Once connected, signing goes on by itself */}
      <LatticePairingSteps />
      <Button
        type="danger"
        text={t('Cancel signing')}
        onPress={cancelSigning}
        hasBottomSpacing={false}
        style={spacings.mtLg}
        testID="lattice-cancel-signing-button"
      />
    </View>
  )
}

export default React.memo(LatticeSigningPairing)
