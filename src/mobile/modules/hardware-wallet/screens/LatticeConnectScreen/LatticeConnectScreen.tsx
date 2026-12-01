import React from 'react'

import GridPlusIcon from '@common/assets/svg/GridPlusIcon'
import { useTranslation } from '@common/config/localization'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import {
  LatticePairingSteps,
  useLatticeContinueToAccounts
} from '@common/modules/hardware-wallets/components/LatticePairing'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

const ICON_SIZE = 64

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

  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent
        withBackButton
        onBackButtonPress={goToPrevRoute}
        title={t('Connect Lattice1')}
        withScroll
      >
        <GridPlusIcon
          style={[flexbox.alignSelfCenter, spacings.mbXl]}
          width={ICON_SIZE}
          height={ICON_SIZE}
        />
        <LatticePairingSteps
          isBusy={isContinuing}
          // Typing the device ID and password or the code means the user connects this
          // Lattice1, so its accounts open right away
          onPaired={continueToAccounts}
          renderConnected={renderConnected}
        />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(LatticeConnectScreen)
