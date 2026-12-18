import React from 'react'
import { View } from 'react-native'

import GridPlusBadgeIcon from '@common/assets/svg/GridPlusBadgeIcon'
import Panel from '@common/components/Panel'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import {
  LatticePairingSteps,
  useLatticeContinueToAccounts
} from '@common/modules/hardware-wallets/components/LatticePairing'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'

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
  const { isNarrowWebLayout } = useCompactLayout()
  const { isContinuing, continueToAccounts, renderConnected } = useLatticeContinueToAccounts()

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
          {/* Left out of a narrow window (e.g. the side panel), to leave room for the steps */}
          {!isNarrowWebLayout && (
            <View style={[flexbox.alignCenter, spacings.mbXl]}>
              <GridPlusBadgeIcon width={ICON_SIZE} height={ICON_SIZE} />
            </View>
          )}
          <LatticePairingSteps
            isBusy={isContinuing}
            // Typing the device ID and password or the code means the user connects this
            // Lattice1, so its accounts open right away
            onPaired={continueToAccounts}
            renderConnected={renderConnected}
          />
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(LatticeConnectScreen)
