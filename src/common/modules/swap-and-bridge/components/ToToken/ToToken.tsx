import { formatUnits, isAddress } from 'ethers'
import React, { FC, memo, useCallback, useMemo } from 'react'
import { SectionListData, View } from 'react-native'

import { SAFE_NETWORKS } from '@ambire-common/consts/safe'
import { EstimationStatus } from '@ambire-common/controllers/estimation/types'
import { SwapAndBridgeFormStatus } from '@ambire-common/libs/swapAndBridge/constants'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import WalletIcon from '@common/assets/svg/WalletIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Button from '@common/components/Button'
import NetworkIcon from '@common/components/NetworkIcon'
import { SectionedSelect } from '@common/components/Select'
import { SelectValue } from '@common/components/Select/types'
import getStyles from '@common/components/TokenAndAmountSelector/styles'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useExchangesInfo from '@common/hooks/useExchangesInfo'
import useGetTokenSelectProps from '@common/hooks/useGetTokenSelectProps'
import useNetworks from '@common/hooks/useNetworks'
import useSafeActivation from '@common/hooks/useSafeActivation'
import useTheme from '@common/hooks/useTheme'
import SwitchTokensButton from '@common/modules/swap-and-bridge/components/SwitchTokensButton'
import ToTokenSelect from '@common/modules/swap-and-bridge/components/ToToken/ToTokenSelect'
import spacings from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'
import { sortNetworksByBalance } from '@common/utils/sorting'
import { getTokenId } from '@common/utils/token'
import { ItemPanel } from '@web/components/TransactionsScreen'

import NotSupportedNetworkTooltip from '../NotSupportedNetworkTooltip'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

type Props = {
  simulationFailed?: boolean
  disabled?: boolean
  openProviderSettingsModal: () => void
}

const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

const AVAILABLE_NETWORKS_SECTION_KEY = 'available-networks'
const SAFE_ACTIVATION_SECTION_KEY = 'safe-activation-networks'
const UNAVAILABLE_NETWORKS_SECTION_KEY = 'unavailable-networks'
// Fixed, as the list positions its rows by height. It fits a description wrapped to two lines
const SAFE_ACTIVATION_SECTION_HEADER_HEIGHT = 88
const UNAVAILABLE_NETWORKS_SECTION_HEADER_HEIGHT = 17
// Matches the side padding of the select rows, so the header text lines up with the network icons
const NETWORK_OPTION_HORIZONTAL_SPACING = isMobile ? spacings.phSm : spacings.ph

/**
 * The networks the Safe account must be activated on get a header explaining why, and the
 * unavailable networks below them get a divider so they don't read as part of that group
 */
const getToNetworksSectionHeaderHeight = (section: SectionListData<SelectValue>) => {
  if (!section.data.length) return 0
  if (section.key === SAFE_ACTIVATION_SECTION_KEY) return SAFE_ACTIVATION_SECTION_HEADER_HEIGHT
  if (section.key === UNAVAILABLE_NETWORKS_SECTION_KEY)
    return UNAVAILABLE_NETWORKS_SECTION_HEADER_HEIGHT

  return 0
}

const ToToken: FC<Props> = ({ simulationFailed, disabled = false, openProviderSettingsModal }) => {
  const { theme, themeType, styles } = useTheme(getStyles)
  const { t } = useTranslation()
  const {
    statuses: swapAndBridgeCtrlStatuses,
    toSelectedToken,
    updateQuoteStatus,
    toTokenShortList,
    toTokenSearchResults,
    toTokenSearchTerm,
    fromSelectedToken,
    quote,
    formStatus,
    toChainId,
    updateToTokenListStatus,
    switchTokensStatus,
    supportedChainIds,
    disabledSwapProviderIds,
    signAccountOpController,
    toTokenMarketData,
    isToTokenSelectionPending
  } = useController('SwapAndBridgeController').state
  const { dispatch: swapAndBridgeDispatch } = useController('SwapAndBridgeController')

  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { state: balancePerNetwork } = useController(
    'SelectedAccountController',
    (state) => state.portfolio.balancePerNetwork
  )
  const networks = useNetworks({
    acc: account,
    allowUndeployedSafeOnChainId: fromSelectedToken?.chainId,
    additionalCheck: {
      chainIds: supportedChainIds,
      reason: t(
        disabledSwapProviderIds.length
          ? 'Network is not supported by the enabled service providers. Enable more providers for wider support'
          : 'Network is not supported by our service provider.'
      )
    }
  })
  const { activateSafe, activatingChainIds } = useSafeActivation(account)
  const isSafeAccount = !!account?.safeCreation

  const handleSwitchFromAndToTokens = useCallback(
    () =>
      swapAndBridgeDispatch({
        type: 'method',
        params: { method: 'switchFromAndToTokens', args: [] }
      }),
    [swapAndBridgeDispatch]
  )

  const handleSetToNetworkValue = useCallback(
    (networkOption: SelectValue) => {
      swapAndBridgeDispatch({
        type: 'method',
        params: {
          method: 'updateForm',
          args: [
            {
              toChainId: networks.filter((n) => String(n.chainId) === networkOption.value)[0]
                ?.chainId
            },
            { isToSelectionByUser: true }
          ]
        }
      })
    },
    [networks, swapAndBridgeDispatch]
  )

  const tokensInToTokenSelect = useMemo(() => {
    if (toTokenSearchTerm) return toTokenSearchResults

    // Token might not be in the short list (if it's pulled from search for example)
    const isSelectTokenMissingInToTokenShortList =
      toSelectedToken &&
      !toTokenShortList.some(
        (tk) => tk.address === toSelectedToken.address && tk.chainId === toSelectedToken.chainId
      )

    return isSelectTokenMissingInToTokenShortList
      ? [toSelectedToken, ...toTokenShortList]
      : toTokenShortList
  }, [toTokenSearchTerm, toTokenSearchResults, toSelectedToken, toTokenShortList])

  // The market data only holds the tokens currently in the list, so this is one lookup
  // per list or search rather than one per row
  const visibleTokensExchangeIds = useMemo(
    () => Object.values(toTokenMarketData).flatMap(({ exchanges }) => exchanges || []),
    [toTokenMarketData]
  )
  const exchangesInfo = useExchangesInfo(visibleTokensExchangeIds)

  const {
    options: toTokenOptions,
    value: toTokenValue,
    amountSelectDisabled: toTokenAmountSelectDisabled
  } = useGetTokenSelectProps({
    tokens: tokensInToTokenSelect,
    token: toSelectedToken ? getTokenId(toSelectedToken) : '',
    networks,
    isLoading: !toTokenShortList.length && updateToTokenListStatus !== 'INITIAL',
    isSelectionPending: isToTokenSelectionPending,
    isToToken: true,
    exchangesInfo
  })

  const shouldShowAmountOnEstimationFailure = useMemo(() => {
    return (
      quote?.selectedRoute?.isSelectedManually &&
      signAccountOpController?.estimation.status === EstimationStatus.Error
    )
  }, [quote?.selectedRoute?.isSelectedManually, signAccountOpController?.estimation.status])

  const isReadyToDisplayAmounts =
    (formStatus === SwapAndBridgeFormStatus.Empty ||
      formStatus === SwapAndBridgeFormStatus.Invalid ||
      formStatus === SwapAndBridgeFormStatus.NoRoutesFound ||
      formStatus === SwapAndBridgeFormStatus.ReadyToSubmit ||
      formStatus === SwapAndBridgeFormStatus.Proceeded ||
      (formStatus === SwapAndBridgeFormStatus.InvalidRouteSelected &&
        quote?.selectedRoute?.isSelectedManually) ||
      shouldShowAmountOnEstimationFailure) &&
    updateQuoteStatus !== 'LOADING'

  const toNetworksOptions: SelectValue[] = useMemo(
    () =>
      sortNetworksByBalance(networks, balancePerNetwork).map((n) => {
        const tooltipId = `network-${n.chainId}-not-supported-tooltip`
        // The service provider supports the network, so it's unavailable only because
        // the Safe account isn't activated on it yet
        const isSafeNotActivated =
          isSafeAccount && !!n.isNotSupported && supportedChainIds.includes(n.chainId)
        const canActivateSafe = isSafeNotActivated && SAFE_NETWORKS.includes(Number(n.chainId))
        // Safe can't be activated at all on networks it doesn't support
        const isSafeNotSupported = isSafeNotActivated && !canActivateSafe
        const isActivatingSafe = activatingChainIds.includes(n.chainId.toString())

        return {
          value: String(n.chainId),
          extraSearchProps: { name: n.name },
          disabled: n.isNotSupported,
          // Listed in their own section, whose header explains why they can't be picked yet
          isSafeActivationNeeded: canActivateSafe,
          keepEnabledLook: canActivateSafe,
          label: (
            <>
              <Text
                fontSize={14}
                appearance="secondaryText"
                weight="medium"
                dataSet={canActivateSafe ? undefined : { tooltipId }}
                style={flexbox.flex1}
                numberOfLines={1}
              >
                {n.name}
              </Text>
              {n.isNotSupported && !canActivateSafe && (
                <NotSupportedNetworkTooltip
                  tooltipId={tooltipId}
                  message={
                    isSafeNotSupported
                      ? t('Safe account not supported on this network')
                      : n.notSupportedReason || t('Network unavailable')
                  }
                />
              )}
              {canActivateSafe && (
                <Button
                  type="secondary"
                  size="tiny"
                  hasBottomSpacing={false}
                  style={[spacings.mlTy, { minWidth: 78, height: 28 }]}
                  disabled={isActivatingSafe}
                  onPress={() => activateSafe(n.chainId)}
                  text={isActivatingSafe ? t('Preparing...') : t('Activate')}
                  testID={`activate-safe-${n.chainId}`}
                />
              )}
            </>
          ),
          icon: <NetworkIcon key={n.chainId.toString()} id={n.chainId.toString()} size={28} />
        }
      }),
    [
      networks,
      balancePerNetwork,
      isSafeAccount,
      supportedChainIds,
      activatingChainIds,
      activateSafe,
      t
    ]
  )

  const getToNetworkSelectValue = useMemo(() => {
    const network = networks.find((n) => Number(n.chainId) === toChainId)
    if (!network) return toNetworksOptions[0]

    return toNetworksOptions.filter((opt) => opt.value === String(network.chainId))[0]
  }, [networks, toChainId, toNetworksOptions])

  // Networks the Safe account can be activated on come before the ones it can't use at all
  const toNetworksSections = useMemo(() => {
    const safeActivationOptions = toNetworksOptions.filter(
      (option) => option.isSafeActivationNeeded
    )
    if (!safeActivationOptions.length)
      return [{ key: AVAILABLE_NETWORKS_SECTION_KEY, data: toNetworksOptions }]

    return [
      {
        key: AVAILABLE_NETWORKS_SECTION_KEY,
        data: toNetworksOptions.filter((option) => !option.disabled)
      },
      { key: SAFE_ACTIVATION_SECTION_KEY, data: safeActivationOptions },
      {
        key: UNAVAILABLE_NETWORKS_SECTION_KEY,
        data: toNetworksOptions.filter(
          (option) => option.disabled && !option.isSafeActivationNeeded
        )
      }
    ]
  }, [toNetworksOptions])

  const renderToNetworksSectionHeader = useCallback(
    ({ section }: { section: SectionListData<SelectValue> }) => {
      const headerHeight = getToNetworksSectionHeaderHeight(section)
      if (headerHeight === 0) return null
      if (section.key === UNAVAILABLE_NETWORKS_SECTION_KEY)
        return (
          <View style={[flexbox.justifyCenter, { height: headerHeight }]}>
            <View style={{ height: 1, backgroundColor: theme.secondaryBorder }} />
          </View>
        )

      return (
        <View style={[spacings.ptTy, { height: headerHeight }]}>
          <View
            style={[
              flexbox.flex1,
              flexbox.justifyCenter,
              NETWORK_OPTION_HORIZONTAL_SPACING,
              { borderTopWidth: 1, borderTopColor: theme.secondaryBorder }
            ]}
          >
            <Text fontSize={12} weight="medium" appearance="secondaryText" style={spacings.mbMi}>
              {t('Not activated yet')}
            </Text>
            <Text fontSize={12} appearance="tertiaryText" numberOfLines={2}>
              {t(
                'Your Safe account needs a one-time activation on these networks before it can receive tokens there.'
              )}
            </Text>
          </View>
        </View>
      )
    },
    [theme.secondaryBorder, t]
  )

  const handleChangeToToken = useCallback(
    ({ address: toSelectedTokenAddr }: SelectValue) => {
      const isSameAsFromToken =
        !!fromSelectedToken &&
        !!toChainId &&
        toSelectedTokenAddr === fromSelectedToken.address &&
        BigInt(toChainId) === fromSelectedToken.chainId

      swapAndBridgeDispatch({
        type: 'method',
        params: {
          method: 'updateForm',
          args: [
            {
              toSelectedTokenAddr,
              // Reset the from token if it's the same. undefined acts as "do nothing", null as reset
              fromSelectedToken: isSameAsFromToken ? null : undefined
            },
            { isToSelectionByUser: true }
          ]
        }
      })
    },
    [fromSelectedToken, toChainId, swapAndBridgeDispatch]
  )

  const handleAddToTokenByAddress = useCallback(
    (searchTerm: string) => {
      const isValidTokenAddress = isAddress(searchTerm)
      if (!isValidTokenAddress) return

      swapAndBridgeDispatch({
        type: 'method',
        params: { method: 'addToTokenByAddress', args: [searchTerm] }
      })
    },
    [swapAndBridgeDispatch]
  )

  const toAmount = useMemo(() => {
    if (
      !quote ||
      !quote.selectedRoute ||
      !quote?.toAsset?.decimals ||
      signAccountOpController?.estimation.status === EstimationStatus.Error
    )
      return '0'

    return formatUnits(quote.selectedRoute.toAmount, quote.toAsset.decimals)
  }, [quote, signAccountOpController?.estimation.status])

  const formattedToAmount = useMemo(() => {
    if (toAmount === '0') return '0'

    return `${formatDecimals(Number(toAmount), 'precise')}`
  }, [toAmount])

  const hasSelectedToToken =
    toTokenValue &&
    typeof toTokenValue === 'object' &&
    'symbol' in toTokenValue &&
    'isPending' in toTokenValue &&
    'pendingBalanceFormatted' in toTokenValue &&
    'balanceFormatted' in toTokenValue
  const hasUsdValue = !!quote?.selectedRoute && isReadyToDisplayAmounts
  // Until a token is picked the balance row would be an empty gap under the network select
  const hasBalanceRow = hasSelectedToToken || hasUsdValue

  return (
    <ItemPanel style={spacings.pvSm}>
      <SwitchTokensButton
        onPress={handleSwitchFromAndToTokens}
        disabled={
          disabled ||
          switchTokensStatus === 'LOADING' ||
          updateQuoteStatus === 'LOADING' ||
          updateToTokenListStatus === 'LOADING'
        }
      />
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignEnd,
          flexbox.justifySpaceBetween,
          hasBalanceRow ? spacings.mbMi : spacings.mb
        ]}
      >
        <Text appearance="secondaryText" fontSize={14} weight="medium" style={spacings.mbSm}>
          {t('You receive')}
        </Text>
        <View style={isWeb ? styles.networkColumn : undefined}>
          <SectionedSelect
            setValue={handleSetToNetworkValue}
            containerStyle={{ ...spacings.mb0, width: isWeb ? '100%' : 150 }}
            sections={toNetworksSections}
            renderSectionHeader={renderToNetworksSectionHeader}
            headerHeight={0}
            getSectionHeaderHeight={getToNetworksSectionHeaderHeight}
            stickySectionHeadersEnabled={false}
            selectStyle={{ ...spacings.phMi, ...spacings.prTy }}
            size="sm"
            value={getToNetworkSelectValue}
            mode="bottomSheet"
            bottomSheetTitle={t('Receive token network')}
            testID="to-network-select"
            disabled={disabled}
          />
        </View>
      </View>
      {hasBalanceRow && (
        <View style={styles.balanceRow}>
          {hasSelectedToToken && (
            <View
              style={[flexbox.directionRow, flexbox.alignCenter]}
              dataSet={createGlobalTooltipDataSet({
                id: 'to-token-balance-tooltip',
                content: t('Balance may be inaccurate'),
                hidden: !simulationFailed
              })}
            >
              <WalletIcon
                width={16}
                height={16}
                color={simulationFailed ? theme.warningDecorative : theme.tertiaryText}
              />
              <Text
                testID="max-available-amount"
                numberOfLines={1}
                fontSize={12}
                style={spacings.mlMi}
                weight="medium"
                appearance="tertiaryText"
                ellipsizeMode="tail"
                color={simulationFailed ? theme.warningDecorative : theme.tertiaryText}
              >
                {`${
                  toTokenValue.isPending
                    ? toTokenValue.pendingBalanceFormatted
                    : toTokenValue.balanceFormatted
                } ${toTokenValue.symbol}`}
              </Text>
            </View>
          )}
          {hasUsdValue && (
            <Text
              fontSize={12}
              color={themeType === THEME_TYPES.DARK ? theme.linkText : theme.primaryAccent}
              weight="medium"
              testID="switch-currency-sab"
              style={{ marginLeft: 'auto' }}
            >
              {formatDecimals(quote?.selectedRoute?.outputValueInUsd || 0, 'price')}
            </Text>
          )}
        </View>
      )}
      <View style={styles.tokenRow}>
        <View style={flexbox.flex1}>
          <ToTokenSelect
            toTokenOptions={toTokenOptions}
            toTokenValue={toTokenValue}
            handleChangeToToken={handleChangeToToken}
            toTokenAmountSelectDisabled={disabled || toTokenAmountSelectDisabled}
            addToTokenByAddressStatus={swapAndBridgeCtrlStatuses.addToTokenByAddress}
            handleAddToTokenByAddress={handleAddToTokenByAddress}
            areAllProvidersDisabled={disabled}
            openProviderSettingsModal={openProviderSettingsModal}
          />
        </View>
        <View
          style={isWeb ? styles.amountColumn : [flexbox.flex1, { maxWidth: '40%' }]}
          pointerEvents="box-none"
        >
          {isReadyToDisplayAmounts ? (
            <Text
              fontSize={20}
              weight="medium"
              numberOfLines={1}
              ellipsizeMode="tail"
              appearance={
                formattedToAmount && formattedToAmount !== '0' ? 'primaryText' : 'secondaryText'
              }
              dataSet={createGlobalTooltipDataSet({
                id: 'to-amount',
                content: toAmount,
                hidden: formattedToAmount === '0'
              })}
              style={{ textAlign: 'right' }}
            >
              {formattedToAmount}
            </Text>
          ) : (
            <SkeletonLoader
              appearance="primaryBackground"
              width={100}
              height={32}
              style={{ marginLeft: 'auto' }}
            />
          )}
        </View>
      </View>
    </ItemPanel>
  )
}

export default memo(ToToken)
