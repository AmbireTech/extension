import React, { useCallback, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'

import GridPlusIcon from '@common/assets/svg/GridPlusIcon'
import Button from '@common/components/Button'
import Panel from '@common/components/Panel'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import useAccountPickerHardwareInit from '@common/modules/hardware-wallets/hooks/useAccountPickerHardwareInit'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import {
  LatticePairing,
  LatticePairingSteps
} from '@web/modules/hardware-wallet/components/LatticePairing'

const ICON_SIZE = 64

/**
 * Connects a GridPlus Lattice1 to import its accounts, without the Lattice Connector:
 * reconnects the saved Lattice1, or pairs one with its device ID, the password Ambire pairs
 * with and the code it shows. Once connected, the account picker lists its accounts.
 */
const LatticeConnectScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { goToPrevRoute } = useOnboardingNavigation()
  const initAccountPicker = useAccountPickerHardwareInit()
  const { isNarrowWebLayout } = useCompactLayout()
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
    ({ isBusy, switchToAnotherLattice }: LatticePairing) => (
      <View>
        <Text fontSize={14} weight="medium" style={spacings.mbXl}>
          {t('Your Lattice1 is connected.')}
        </Text>
        <Button
          text={isContinuing ? t('Loading accounts...') : t('Continue')}
          disabled={isContinuing || isBusy}
          onPress={continueToAccounts}
          testID="lattice-continue-button"
        />
        <Button
          type="outline"
          text={t('Use another Lattice1')}
          disabled={isContinuing || isBusy}
          onPress={switchToAnotherLattice}
          hasBottomSpacing={false}
          testID="lattice-use-another-button"
        />
      </View>
    ),
    [isContinuing, continueToAccounts, t]
  )

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      <TabLayoutWrapperMainContent>
        <Panel
          spacingsSize="small"
          type="onboarding"
          withBackButton
          onBackButtonPress={goToPrevRoute}
          title={t('Connect Lattice1')}
        >
          {/* The panel has a maximum height and hides what doesn't fit (e.g. an error above the
              relay address field), so its content scrolls */}
          <ScrollView>
            {/* Left out of a narrow window (e.g. the side panel), to leave room for the steps */}
            {!isNarrowWebLayout && (
              <View style={[flexbox.alignCenter, spacings.mbXl]}>
                <GridPlusIcon width={ICON_SIZE} height={ICON_SIZE} />
              </View>
            )}
            <LatticePairingSteps
              isBusy={isContinuing}
              // Typing the device ID and password or the code means the user connects this
              // Lattice1, so its accounts open right away
              onPaired={continueToAccounts}
              renderConnected={renderConnected}
            />
          </ScrollView>
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(LatticeConnectScreen)
