import React, { useCallback, useRef, useState } from 'react'
import { View } from 'react-native'

import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useAccountPickerHardwareInit from '@common/modules/hardware-wallets/hooks/useAccountPickerHardwareInit'
import spacings from '@common/styles/spacings'

import { LATTICE_SECONDARY_BUTTON_TYPE, LatticeStepParts } from './latticeStepLayout'

import type { LatticePairing } from './useLatticePairing'

/**
 * What the Lattice1 connect screens do once it is connected: open the account picker with its
 * accounts. Gives the props for `LatticePairingSteps`: `isContinuing` for its `isBusy`,
 * `continueToAccounts` for its `onPaired` and `renderConnected`, which shows "Continue" and
 * "Use another Lattice1" when the saved Lattice1 reconnected by itself.
 */
const useLatticeContinueToAccounts = () => {
  const { t } = useTranslation()
  const initAccountPicker = useAccountPickerHardwareInit()
  // Blocks a second press while the account picker is set up, without waiting for a re-render
  const isContinuingRef = useRef(false)
  const [isContinuing, setIsContinuing] = useState(false)

  const continueToAccounts = useCallback(async () => {
    if (isContinuingRef.current) return

    isContinuingRef.current = true
    setIsContinuing(true)
    try {
      // Moves on to the account picker once the controller has set it up
      await initAccountPicker({ type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE' })
    } catch (e) {
      // The controller reports its own failures, here the button only becomes usable again
      console.error('Failed to set the account picker up for the Lattice1', e)
    } finally {
      isContinuingRef.current = false
      setIsContinuing(false)
    }
  }, [initAccountPicker])

  const renderConnected = useCallback(
    ({ isBusy, switchToAnotherLattice }: LatticePairing): LatticeStepParts => ({
      content: (
        <Text fontSize={14} weight="medium" style={spacings.mbXl}>
          {t('Your Lattice1 is connected.')}
        </Text>
      ),
      actions: (
        <View>
          <Button
            text={isContinuing ? t('Loading accounts...') : t('Continue')}
            disabled={isContinuing || isBusy}
            onPress={continueToAccounts}
            testID="lattice-continue-button"
          />
          <Button
            type={LATTICE_SECONDARY_BUTTON_TYPE}
            text={t('Use another Lattice1')}
            disabled={isContinuing || isBusy}
            onPress={switchToAnotherLattice}
            hasBottomSpacing={false}
            testID="lattice-use-another-button"
          />
        </View>
      )
    }),
    [isContinuing, continueToAccounts, t]
  )

  return { isContinuing, continueToAccounts, renderConnected }
}

export default useLatticeContinueToAccounts
