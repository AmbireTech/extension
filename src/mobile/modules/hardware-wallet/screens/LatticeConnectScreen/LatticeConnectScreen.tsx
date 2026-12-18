import React, { useCallback } from 'react'

import GridPlusBadgeIcon from '@common/assets/svg/GridPlusBadgeIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import {
  LatticePairingSteps,
  LatticeStepLayout,
  useLatticeContinueToAccounts
} from '@common/modules/hardware-wallets/components/LatticePairing'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

// Like the Ledger and Trezor connect screens
const ICON_SIZE = 96

/**
 * Connects a GridPlus Lattice1 to import its accounts: reconnects the saved Lattice1, or pairs
 * one with its device ID, the password Ambire pairs with and the code it shows. The phone talks
 * to the Lattice1 through the GridPlus relay, so both only need to be online. Once connected,
 * the account picker lists its accounts.
 */
const LatticeConnectScreen = () => {
  const { t } = useTranslation()
  const { goToPrevRoute } = useOnboardingNavigation()
  const { isContinuing, continueToAccounts, renderConnected } = useLatticeContinueToAccounts()

  // Each step's buttons are pinned in the footer, which stays above the keyboard the device ID
  // and code fields open, like on the other connect screens
  const renderScreen: LatticeStepLayout = useCallback(
    ({ step, content, actions }) => (
      <MobileLayoutContainer footer={actions || undefined}>
        <MobileLayoutWrapperMainContent
          withBackButton
          onBackButtonPress={goToPrevRoute}
          title={t('Connect Lattice1')}
          withScroll
        >
          <GridPlusBadgeIcon
            style={[flexbox.alignSelfCenter, spacings.mbXl]}
            width={ICON_SIZE}
            height={ICON_SIZE}
          />
          {/* What to do on the Lattice1 before connecting it, like the Ledger and Trezor screens.
              Its wording is the one the signing window shows when the Lattice1 can't be reached */}
          {step === 'credentials' && (
            <>
              <Text weight="medium" style={spacings.mbSm} fontSize={14}>
                {t('1. Turn on your Lattice1 and enter its PIN to unlock it.')}
              </Text>
              <Text weight="medium" style={spacings.mbXl} fontSize={14}>
                {t('2. Connect it to the internet (Wi-Fi).')}
              </Text>
            </>
          )}
          {content}
        </MobileLayoutWrapperMainContent>
      </MobileLayoutContainer>
    ),
    [goToPrevRoute, t]
  )

  return (
    <LatticePairingSteps
      isBusy={isContinuing}
      // Typing the device ID and password or the code means the user connects this
      // Lattice1, so its accounts open right away
      onPaired={continueToAccounts}
      renderConnected={renderConnected}
      layout={renderScreen}
    />
  )
}

export default React.memo(LatticeConnectScreen)
