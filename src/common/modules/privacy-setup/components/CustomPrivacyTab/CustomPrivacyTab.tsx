import React, { FC, useCallback, useEffect, useMemo } from 'react'
import { View } from 'react-native'

import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import ControlOption from '@common/components/ControlOption'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import usePrevious from '@common/hooks/usePrevious'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import NewFeaturesControlOption from '@common/modules/privacy-setup/components/NewFeaturesControlOption'
import { countNetworkConnectionTypes, RpcType } from '@common/modules/privacy-setup/helpers/rpc'
import usePrivacyMode from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'
import { OptOutEnableProvider } from '@common/modules/settings/components/PrivacyOptOuts/optOutEnableContext'
import PrivacyOptOutsList from '@common/modules/settings/components/PrivacyOptOuts/PrivacyOptOutsList'
import { selectMaxPrivacy, selectNewFeaturesOff } from '@common/selectors/featureFlags'
import spacings from '@common/styles/spacings'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

// The user's own first, as those are the ones they picked
const RPC_TYPES_IN_SUMMARY: RpcType[] = ['own', 'public', 'ambire']

const selectAllNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks

type Props = {
  onNetworkConnectionPress: () => void
}

/** The privacy opt-outs one by one, and the way the wallet connects to each network */
const CustomPrivacyTab: FC<Props> = ({ onNetworkConnectionPress }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: allNetworks } = useController('NetworksController', selectAllNetworks)
  const { state: maxPrivacy, dispatch: featureFlagsDispatch } = useController(
    'FeatureFlagsController',
    selectMaxPrivacy
  )
  const { state: newFeaturesOff } = useController('FeatureFlagsController', selectNewFeaturesOff)
  const { addToast } = useToast()
  const privacyMode = usePrivacyMode()
  const previousPrivacyMode = usePrevious<PrivacyMode>(privacyMode)

  const rpcTypeLabels = useRpcTypeLabels()

  // Here the privacy changes one option at a time, so turning one on leaves max privacy. The
  // Max privacy tab and the rest of the app add it as an exception instead
  const leaveMaxPrivacy = useCallback(() => {
    if (!maxPrivacy) return

    featureFlagsDispatch({ type: 'method', params: { method: 'leaveMaxPrivacy', args: [] } })
  }, [featureFlagsDispatch, maxPrivacy])

  // Every option here can take the user out of max privacy, and nothing else on the tab says so
  useEffect(() => {
    if (previousPrivacyMode !== 'max' || privacyMode !== 'custom') return

    addToast(
      t("You're no longer in Max privacy. To go back to it, turn it on in the Max privacy tab."),
      { type: 'info' }
    )
  }, [addToast, previousPrivacyMode, privacyMode, t])

  // Only the enabled networks, as many are off by default and the wallet doesn't connect to them
  const networkConnectionSummary = useMemo(() => {
    const counts = countNetworkConnectionTypes(allNetworks)
    const usedRpcTypes = RPC_TYPES_IN_SUMMARY.filter((type) => counts[type])
    const [onlyRpcType] = usedRpcTypes
    if (usedRpcTypes.length === 1 && onlyRpcType) {
      const count = counts[onlyRpcType]
      return count === 1
        ? t('{{rpc}} on 1 network', { rpc: rpcTypeLabels[onlyRpcType] })
        : t('{{rpc}} on all {{count}} networks', { rpc: rpcTypeLabels[onlyRpcType], count })
    }

    return usedRpcTypes
      .map((type) => t('{{rpc}} on {{count}}', { rpc: rpcTypeLabels[type], count: counts[type] }))
      .join(' · ')
  }, [allNetworks, rpcTypeLabels, t])

  const getIntroText = () => {
    if (maxPrivacy)
      return t(
        'Turning on anything here takes you out of Max privacy. To keep it on, add an exception in the Max privacy tab.'
      )
    if (newFeaturesOff) return t('Starts from Max privacy. Turn on what you need.')

    return t("Starts from Default. Turn off what you don't want.")
  }

  return (
    <View>
      <Text type="caption" appearance="secondaryText" style={spacings.mbSm}>
        {getIntroText()}
      </Text>
      <NewFeaturesControlOption />
      <ControlOption
        style={spacings.mbTy}
        title={t('Network connection')}
        description={networkConnectionSummary}
        forceDescriptionOnMobile
        isDescriptionBelow
        renderIcon={<PrivacyItemIconTile type="network" />}
        onPress={onNetworkConnectionPress}
        testID="privacy-network-connection-btn"
      >
        <ChevronRightIcon color={theme.iconPrimary} />
      </ControlOption>
      <OptOutEnableProvider value={leaveMaxPrivacy}>
        <PrivacyOptOutsList />
      </OptOutEnableProvider>
    </View>
  )
}

export default React.memo(CustomPrivacyTab)
