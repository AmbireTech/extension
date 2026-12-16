import { isHexString } from 'ethers'
import React, { FC, useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'

import { WARNINGS } from '@ambire-common/consts/signAccountOp/errorHandling'
import { Network } from '@ambire-common/interfaces/network'
import { SigningStatus } from '@ambire-common/interfaces/signAccountOp'
import { isSmartAccount } from '@ambire-common/libs/account/account'
import { isNegligibleSimulationReceive } from '@ambire-common/libs/portfolio/helpers'
import { TokenResult } from '@ambire-common/libs/portfolio/interfaces'
import { IncomingTokenSaleRisk } from '@ambire-common/libs/sellCheck/sellCheck'
import ErrorIcon from '@common/assets/svg/ErrorIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import SuccessIcon from '@common/assets/svg/SuccessIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Alert from '@common/components/Alert'
import ScrollableWrapper, { WRAPPER_TYPES } from '@common/components/ScrollableWrapper'
import Text from '@common/components/Text'
import Nft from '@common/components/TokenOrNft/components/Nft'
import { isMobile } from '@common/config/env'
import { Trans, useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import PendingTokenSummary from '@common/modules/sign-account-op/components/PendingTokenSummary'
import TenderlySimulation from '@common/modules/sign-account-op/components/TenderlySimulation'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import { getIsSimulationOutdated, isAccountOpSimulationCurrent } from './helpers'
import SimulationSkeleton from './SimulationSkeleton'
import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  network?: Network
  // marks whether the estimation has been done regardless
  // of whether the estimation returned an error or not
  isEstimationComplete: boolean
  isViewOnly: boolean
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

/** The strongest sale risk of the incoming tokens, which the "Assets in" card warns about */
const getAssetsInSaleRiskKind = (
  tokens: TokenResult[],
  saleRiskByToken: Map<string, IncomingTokenSaleRisk>
): IncomingTokenSaleRisk['kind'] | null => {
  const kinds = tokens.map((token) => saleRiskByToken.get(token.address.toLowerCase())?.kind)
  if (kinds.includes('cannot-sell')) return 'cannot-sell'
  if (kinds.includes('high-sell-fee')) return 'high-sell-fee'

  return null
}

const Simulation: FC<Props> = ({ network, isEstimationComplete, isViewOnly }) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  // Side by side, the two cards are too narrow for an amount, a symbol and a fiat value to fit on
  // one line, so a compact layout stacks them the way mobile does
  const { isCompactLayout } = useCompactLayout()
  const signAccountOpState = useController('SignAccountOpController').state
  const {
    state: {
      portfolio: { tokens, collections, portfolioState, networkSimulatedAccountOp }
    }
  } = useController('SelectedAccountController')
  const [initialSimulationLoaded, setInitialSimulationLoaded] = useState(false)
  const [shouldRespectIsLoading, setShouldRespectIsLoading] = useState(true)
  const { state: networks } = useController('NetworksController', selectNetworks)
  const isSafeDeploy = !!signAccountOpState?.accountOp.meta?.isSafeDeploy

  const currentNetworkSimulatedAccountOp = network?.chainId
    ? networkSimulatedAccountOp[network.chainId.toString()]
    : undefined
  const isCurrentAccountOpSimulated = isAccountOpSimulationCurrent(
    signAccountOpState?.accountOp.id,
    currentNetworkSimulatedAccountOp?.id
  )

  const pendingTokens = useMemo(() => {
    if (signAccountOpState?.accountOp && network && isCurrentAccountOpSimulated) {
      const pendingData = portfolioState[network.chainId.toString()]

      if (!pendingData || !pendingData.isReady || !pendingData.result) return []

      // Dust is left out here, so a transaction that only adds dust shows "No changes"
      return tokens.filter(
        (token) =>
          token.chainId === network.chainId &&
          !!token.simulationAmount &&
          !isNegligibleSimulationReceive(token)
      )
    }
    return []
  }, [isCurrentAccountOpSimulated, network, portfolioState, signAccountOpState?.accountOp, tokens])

  const portfolioNetworkState = useMemo(() => {
    if (!signAccountOpState?.accountOp || !network?.chainId) return null

    return portfolioState[network.chainId.toString()]
  }, [network, portfolioState, signAccountOpState?.accountOp])

  const pendingSendTokens = useMemo(
    () => pendingTokens.filter((token) => token.simulationAmount! < 0),
    [pendingTokens]
  )
  const pendingSendCollection = useMemo(() => {
    if (
      isCurrentAccountOpSimulated &&
      signAccountOpState?.accountOp?.accountAddr &&
      network?.chainId
    )
      return (
        collections?.filter(
          (i) => i.postSimulation?.sending && i.postSimulation.sending.length > 0
        ) || []
      )
    return []
  }, [
    collections,
    isCurrentAccountOpSimulated,
    network?.chainId,
    signAccountOpState?.accountOp?.accountAddr
  ])

  const pendingReceiveCollection = useMemo(() => {
    if (
      isCurrentAccountOpSimulated &&
      signAccountOpState?.accountOp?.accountAddr &&
      network?.chainId
    )
      return (
        collections?.filter(
          (i) => i.postSimulation?.receiving && i.postSimulation.receiving.length > 0
        ) || []
      )
    return []
  }, [
    collections,
    isCurrentAccountOpSimulated,
    network?.chainId,
    signAccountOpState?.accountOp?.accountAddr
  ])

  const pendingReceiveTokens = useMemo(
    () => pendingTokens.filter((token) => token.simulationAmount! > 0),
    [pendingTokens]
  )

  const hasAssetsOut = !!pendingSendTokens.length || !!pendingSendCollection.length
  const hasAssetsIn = !!pendingReceiveTokens.length || !!pendingReceiveCollection.length

  const simulationErrorMsg = useMemo(() => {
    if (portfolioNetworkState?.isLoading && !initialSimulationLoaded) return ''

    if (portfolioNetworkState?.criticalError) {
      if (isHexString(portfolioNetworkState?.criticalError.simulationErrorMsg)) {
        return `Please report this error to our team: ${portfolioNetworkState?.criticalError.simulationErrorMsg}`
      }
      return portfolioNetworkState?.criticalError.simulationErrorMsg || 'Unknown error'
    }

    const simulationError = portfolioNetworkState?.errors.find((err) => err.simulationErrorMsg)
    if (simulationError) {
      if (isHexString(simulationError)) {
        return `Please report this error to our team: ${simulationError.simulationErrorMsg}`
      }
      return simulationError.simulationErrorMsg
    }

    return ''
  }, [
    portfolioNetworkState?.isLoading,
    portfolioNetworkState?.criticalError,
    portfolioNetworkState?.errors,
    initialSimulationLoaded
  ])

  const isSimulationOutdated = useMemo(() => {
    if (!network?.chainId) return false

    return getIsSimulationOutdated({
      currentAccountOpId: signAccountOpState?.accountOp.id,
      simulatedAccountOpId: currentNetworkSimulatedAccountOp?.id,
      hasInitialSimulationLoaded: initialSimulationLoaded,
      hasSimulationError: !!simulationErrorMsg
    })
  }, [
    currentNetworkSimulatedAccountOp?.id,
    initialSimulationLoaded,
    network?.chainId,
    signAccountOpState?.accountOp.id,
    simulationErrorMsg
  ])

  useEffect(() => {
    if (!portfolioNetworkState) return
    if (!portfolioNetworkState.isLoading) setShouldRespectIsLoading(false)
  }, [portfolioNetworkState])

  const isReloading = useMemo(() => {
    if (!network?.chainId || !initialSimulationLoaded) return false
    if (!isEstimationComplete) return true
    return false
  }, [initialSimulationLoaded, isEstimationComplete, network?.chainId])

  const shouldShowLoader = useMemo(() => {
    if (isSafeDeploy) return !isEstimationComplete || !signAccountOpState?.isInitialized

    return (
      (!!portfolioNetworkState?.isLoading && shouldRespectIsLoading) ||
      isReloading ||
      isSimulationOutdated ||
      !signAccountOpState?.isInitialized
    )
  }, [
    isSafeDeploy,
    isEstimationComplete,
    portfolioNetworkState?.isLoading,
    shouldRespectIsLoading,
    isReloading,
    isSimulationOutdated,
    signAccountOpState?.isInitialized
  ])

  const simulationView:
    | 'no-changes'
    | 'changes'
    | 'error'
    | 'error-handled-elsewhere'
    | 'simulation-not-supported'
    | null = useMemo(() => {
    if (shouldShowLoader || !signAccountOpState?.isInitialized) return null

    if (isSafeDeploy) return 'no-changes'

    // If the user is view only we are not displaying the error elsewhere
    // thus we have to show it in the Simulation
    if (signAccountOpState?.status?.type === SigningStatus.EstimationError && !isViewOnly)
      return 'error-handled-elsewhere'

    if (simulationErrorMsg) return 'error'

    if (pendingSendCollection.length || pendingReceiveCollection.length || pendingTokens.length)
      return 'changes'

    // no-changes from here
    if (
      signAccountOpState?.account &&
      !isSmartAccount(signAccountOpState.account) &&
      !!network?.rpcNoStateOverride
    )
      return 'simulation-not-supported'

    return 'no-changes'
  }, [
    shouldShowLoader,
    signAccountOpState?.isInitialized,
    isSafeDeploy,
    signAccountOpState?.status?.type,
    signAccountOpState?.account,
    isViewOnly,
    simulationErrorMsg,
    pendingSendCollection.length,
    pendingReceiveCollection.length,
    pendingTokens.length,
    network?.rpcNoStateOverride
  ])

  const hasSignificantBalanceDecrease = useMemo(
    () =>
      !!signAccountOpState?.banners.some(
        (banner) => banner.id === WARNINGS.significantBalanceDecrease.id
      ),
    [signAccountOpState?.banners]
  )
  // The warning is about the assets leaving the account, so it's shown only on the "Assets out"
  // card - without a simulation that has assets out, there's nothing to attach it to
  const isBalanceDecreaseShownOnAssetsOut =
    hasSignificantBalanceDecrease && simulationView === 'changes' && hasAssetsOut

  const incomingTokenSaleRisks = signAccountOpState?.incomingTokenSaleRisks
  const saleRiskByToken = useMemo(
    () => new Map((incomingTokenSaleRisks || []).map((risk) => [risk.address.toLowerCase(), risk])),
    [incomingTokenSaleRisks]
  )
  // Like the balance decrease, the sale risks are shown only on the card of the tokens they're
  // about: "Assets in"
  const assetsInSaleRiskKind =
    simulationView === 'changes'
      ? getAssetsInSaleRiskKind(pendingReceiveTokens, saleRiskByToken)
      : null
  const assetsInWarning = useMemo(() => {
    if (!assetsInSaleRiskKind) return null

    if (assetsInSaleRiskKind === 'cannot-sell')
      return {
        Icon: ErrorIcon,
        borderColor: theme.errorDecorative,
        headerBackgroundColor: theme.errorBackground,
        textColor: theme.errorText,
        title: t("Assets in · can't be sold"),
        footer: t(
          'You may never be able to sell this token. Scam tokens often let anyone buy them, then block selling.'
        )
      }

    return {
      Icon: WarningIcon,
      borderColor: theme.warningDecorative,
      headerBackgroundColor: theme.warningBackground,
      textColor: theme.warningText,
      title: t('Assets in · high selling fee'),
      footer: t(
        'In a test sale, the token kept a large part of the value. You would get much less back than it shows here.'
      )
    }
  }, [assetsInSaleRiskKind, t, theme])

  useEffect(() => {
    if (simulationView && !initialSimulationLoaded) {
      setInitialSimulationLoaded(true)
    }
  }, [initialSimulationLoaded, simulationView])

  return (
    <View style={[styles.simulationSection, isCompactLayout && spacings.pbSm]}>
      {simulationView === 'changes' && (
        <View style={[!isCompactLayout && flexbox.directionRow, flexbox.flex1]}>
          {hasAssetsOut && (
            <View
              style={[
                styles.simulationContainer,
                !isCompactLayout && styles.simulationContainerWide,
                isBalanceDecreaseShownOnAssetsOut && styles.simulationContainerWarning,
                hasAssetsIn && (isCompactLayout ? spacings.mbTy : spacings.mrTy)
              ]}
            >
              <View
                style={[
                  styles.simulationContainerHeader,
                  isBalanceDecreaseShownOnAssetsOut && styles.simulationContainerHeaderWarning
                ]}
              >
                {isBalanceDecreaseShownOnAssetsOut ? (
                  <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
                    <WarningIcon width={16} height={16} color={theme.warningDecorative} />
                    <Text
                      fontSize={14}
                      weight="semiBold"
                      color={theme.warningText}
                      numberOfLines={1}
                      style={[spacings.mlMi, flexbox.flex1]}
                    >
                      {t('Assets out · large decrease')}
                    </Text>
                  </View>
                ) : (
                  <Text
                    fontSize={14}
                    weight="semiBold"
                    appearance="secondaryText"
                    numberOfLines={1}
                  >
                    {t('Assets out')}
                  </Text>
                )}
                {!hasAssetsIn && <TenderlySimulation />}
              </View>
              <ScrollableWrapper
                type={isMobile || isCompactLayout ? WRAPPER_TYPES.VIEW : WRAPPER_TYPES.SCROLL_VIEW}
                style={styles.simulationScrollView}
                contentContainerStyle={{ flexGrow: 1 }}
              >
                {pendingSendTokens?.map((token, i) => {
                  return (
                    <PendingTokenSummary
                      key={token.address}
                      token={token}
                      chainId={network?.chainId}
                      hasBottomSpacing={
                        i < pendingSendTokens.length - 1 || pendingSendCollection.length > 0
                      }
                    />
                  )
                })}
                {pendingSendCollection
                  .map(({ name, postSimulation, address }) =>
                    postSimulation?.sending?.map((itemId: bigint) => {
                      if (!network) return null

                      return (
                        <Nft
                          key={address + itemId}
                          tokenId={itemId}
                          network={network}
                          networks={networks}
                          address={address}
                          nftInfo={{
                            name
                          }}
                          hideSendNft
                          style={spacings.mbMi}
                        />
                      )
                    })
                  )
                  .flat()}
              </ScrollableWrapper>
              {isBalanceDecreaseShownOnAssetsOut && (
                <View style={styles.simulationWarningFooter}>
                  <InfoIcon width={14} height={14} color={theme.warningText} />
                  <Text
                    fontSize={12}
                    color={theme.warningText}
                    style={[spacings.mlTy, flexbox.flex1]}
                  >
                    {t(
                      'May be inaccurate when moving funds to another network or providing liquidity.'
                    )}
                  </Text>
                </View>
              )}
            </View>
          )}
          {hasAssetsIn && (
            <View
              style={[
                styles.simulationContainer,
                !isCompactLayout && styles.simulationContainerWide,
                !!assetsInWarning && { borderColor: assetsInWarning.borderColor }
              ]}
            >
              <View
                style={[
                  styles.simulationContainerHeader,
                  !!assetsInWarning && { backgroundColor: assetsInWarning.headerBackgroundColor }
                ]}
              >
                {assetsInWarning ? (
                  <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
                    <assetsInWarning.Icon
                      width={16}
                      height={16}
                      color={assetsInWarning.borderColor}
                    />
                    <Text
                      fontSize={14}
                      weight="semiBold"
                      color={assetsInWarning.textColor}
                      numberOfLines={1}
                      style={[spacings.mlMi, flexbox.flex1]}
                    >
                      {assetsInWarning.title}
                    </Text>
                  </View>
                ) : (
                  <Text
                    fontSize={14}
                    weight="semiBold"
                    appearance="secondaryText"
                    numberOfLines={1}
                  >
                    {t('Assets in')}
                  </Text>
                )}
                <TenderlySimulation />
              </View>
              <ScrollableWrapper
                type={isMobile || isCompactLayout ? WRAPPER_TYPES.VIEW : WRAPPER_TYPES.SCROLL_VIEW}
                style={styles.simulationScrollView}
                contentContainerStyle={{ flexGrow: 1 }}
              >
                {pendingReceiveTokens?.map((token, i) => {
                  return (
                    <PendingTokenSummary
                      key={token.address}
                      token={token}
                      chainId={network?.chainId}
                      hasBottomSpacing={
                        i < pendingReceiveTokens.length - 1 || pendingReceiveCollection.length > 0
                      }
                      saleRisk={saleRiskByToken.get(token.address.toLowerCase())}
                    />
                  )
                })}
                {pendingReceiveCollection
                  .map(({ name, postSimulation, address }) =>
                    postSimulation?.receiving?.map((itemId: bigint) => {
                      if (!network) return null

                      return (
                        <Nft
                          key={address + itemId}
                          tokenId={itemId}
                          network={network}
                          networks={networks}
                          address={address}
                          nftInfo={{
                            name
                          }}
                          hideSendNft
                          style={spacings.mbMi}
                        />
                      )
                    })
                  )
                  .flat()}
              </ScrollableWrapper>
              {!!assetsInWarning && (
                <View style={styles.simulationWarningFooter}>
                  <InfoIcon width={14} height={14} color={assetsInWarning.textColor} />
                  <Text
                    fontSize={12}
                    color={assetsInWarning.textColor}
                    style={[spacings.mlTy, flexbox.flex1]}
                  >
                    {assetsInWarning.footer}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {simulationView === 'error-handled-elsewhere' && (
        <Alert
          type="info"
          title={t('The simulation could not be completed because of the transaction problem.')}
        />
      )}

      {simulationView === 'error' && (
        <Alert
          type="error"
          title={t('Unable to simulate the transaction. Proceed with caution.')}
        />
      )}
      {simulationView === 'no-changes' && (
        <View style={styles.simulationContainer}>
          <View style={styles.simulationContainerHeader}>
            <Text fontSize={14} weight="semiBold" appearance="secondaryText" numberOfLines={1}>
              {t('Assets in/out')}
            </Text>
            <TenderlySimulation />
          </View>
          <View
            style={[
              styles.simulationScrollView,
              flexbox.directionRow,
              flexbox.flex1,
              flexbox.alignCenter
            ]}
          >
            <SuccessIcon color={theme.successDecorative} />
            <Text
              color={theme.successDecorative}
              style={[spacings.mlSm, flexbox.flex1]}
              fontSize={isMobile ? 14 : 16}
              appearance="secondaryText"
            >
              {t('No token balance changes detected')}
            </Text>
          </View>
        </View>
      )}
      {simulationView === 'simulation-not-supported' && (
        <Alert
          type="warning"
          isTypeLabelHidden
          title={
            <Trans>
              The RPC cannot perform simulations for EOA accounts. Try changing the RPC from
              Settings. If you wish to proceed regardless, please carefully review the transaction
              preview below.
            </Trans>
          }
        />
      )}
      {shouldShowLoader && <SimulationSkeleton />}
    </View>
  )
}

export default React.memo(Simulation)
