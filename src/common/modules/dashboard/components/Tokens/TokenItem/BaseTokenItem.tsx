import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Image, View } from 'react-native'

import { FormatType } from '@ambire-common/utils/formatDecimals/formatDecimals'
import rewardsImage from '@common/assets/images/AmbireLogoLikeCoin.png'
import BatchIcon from '@common/assets/svg/BatchIcon'
import PendingToBeConfirmedIcon from '@common/assets/svg/PendingToBeConfirmedIcon'
import SwapAndBridgeIcon from '@common/assets/svg/SwapAndBridgeIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Text from '@common/components/Text'
import TokenIcon from '@common/components/TokenIcon'
import XWalletConversionTooltip from '@common/components/XWalletConversionTooltip'
import XWalletLegacyBadge from '@common/components/XWalletLegacyBadge'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import DashboardBannerBottomSheet from '@common/modules/dashboard/components/DashboardBanners/DashboardBannerBottomSheet'
import getAndFormatTokenDetails from '@common/modules/dashboard/helpers/getTokenDetails'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings, { SPACING_2XL, SPACING_TY } from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexboxStyles from '@common/styles/utils/flexbox'
import { getTokenId } from '@common/utils/token'
import { privateValue } from '@common/utils/ui'

import PendingBadge from './PendingBadge'
import getStyles from './styles'

import type { RequestsController } from '@ambire-common/controllers/requests/requests'
import type { SelectedAccountController } from '@ambire-common/controllers/selectedAccount/selectedAccount'
import type { CallsUserRequest } from '@ambire-common/interfaces/userRequest'
import type { TokenResult } from '@ambire-common/libs/portfolio'
import type { PendingDelivery } from '@ambire-common/libs/swapAndBridge/pendingDeliveries'
import type { WalletStateController } from '@common/controllers/wallet-state'

const selectIsPrivacyModeEnabled = (state: WalletStateController) => state.isPrivacyModeEnabled
const selectVisibleUserRequests = (state: RequestsController) => state.visibleUserRequests

/** Whether two lists of route ids hold the same ids, in the same order */
const getIsSameRouteIds = (one: string[] | undefined, two: string[]) =>
  !!one && one.length === two.length && one.every((id, index) => id === two[index])

type Props = {
  token: TokenResult
  extraActions?: React.ReactNode
  rewardsStyle?: boolean
  borderRadius?: number
  decimalRulesType?: FormatType
  hasBottomSpacing?: boolean
  onPress?: () => void
  wrapperTestID?: string
  /** What in-progress swaps and bridges will still move of the token (see `usePendingDeliveries`) */
  pendingDelivery?: PendingDelivery
}

const BaseTokenItem = ({
  token,
  extraActions,
  rewardsStyle,
  borderRadius,
  decimalRulesType = 'amount',
  hasBottomSpacing = false,
  onPress,
  wrapperTestID,
  pendingDelivery
}: Props) => {
  const {
    symbol,
    address,
    chainId,
    flags: { onGasTank }
  } = token

  const selectSimulatedAccountOp = useCallback(
    (state: SelectedAccountController) =>
      state.portfolio?.networkSimulatedAccountOp?.[chainId.toString()],
    [chainId]
  )
  const { state: simulatedAccountOp } = useController(
    'SelectedAccountController',
    selectSimulatedAccountOp
  )
  const { state: isPrivacyModeEnabled } = useController(
    'WalletStateController',
    selectIsPrivacyModeEnabled
  )
  const { state: visibleUserRequests, dispatch: requestsDispatch } = useController(
    'RequestsController',
    selectVisibleUserRequests
  )
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { styles, theme } = useTheme(getStyles)
  const { navigate } = useNavigation()
  const {
    ref: pendingDeliverySheetRef,
    open: openPendingDeliverySheet,
    close: closePendingDeliverySheet
  } = useSheetRef()
  // The routes stay in the sheet after they finish, so it doesn't disappear while the user
  // is looking at it, but shows how the swap or bridge ended, like the banner's sheet does
  const [sheetActiveRouteIds, setSheetActiveRouteIds] = useState<string[]>()

  useEffect(() => {
    if (!pendingDelivery) return

    // The delivery is a new object on every update of the routes (e.g. a status poll), so the
    // ids are kept as they are when they didn't change, to not re-render the row for nothing
    const { activeRouteIds } = pendingDelivery
    setSheetActiveRouteIds((prevIds) =>
      getIsSameRouteIds(prevIds, activeRouteIds) ? prevIds : activeRouteIds
    )
  }, [pendingDelivery])

  const [bindAnim, animStyle, isHovered] = useCustomHover({
    property: 'backgroundColor',
    values: { from: theme.primaryBackground, to: theme.secondaryBackground }
  })
  const tokenId = getTokenId(token)
  const {
    balanceFormatted,
    balance,
    balanceLatestFormatted,
    balanceUSDFormatted,
    isPending: hasPendingBadges,
    pendingBalance,
    change24h,
    change24hFormatted,
    pendingBalanceFormatted,
    pendingBalanceUSDFormatted,
    pendingToBeSigned,
    pendingToBeSignedFormatted,
    pendingToBeConfirmed,
    pendingToBeConfirmedFormatted,
    pendingDelivery: pendingDeliveryAmount,
    pendingDeliveryFormatted
  } = useMemo(
    () =>
      getAndFormatTokenDetails(token, undefined, simulatedAccountOp, {
        decimalRulesType,
        pendingDelivery: pendingDelivery?.amount
      }),
    [token, simulatedAccountOp, decimalRulesType, pendingDelivery?.amount]
  )

  const isPending = !!hasPendingBadges

  const openPendingRequest = useCallback(() => {
    const networkRequests = visibleUserRequests.filter(
      (r) =>
        r.kind === 'calls' &&
        r.meta.accountAddr === simulatedAccountOp?.accountAddr &&
        r.meta.chainId === simulatedAccountOp?.chainId
    ) as CallsUserRequest[]
    const pendingRequest =
      networkRequests.find((r) => r.signAccountOp.accountOp.id === simulatedAccountOp?.id) ||
      networkRequests[0]
    if (!pendingRequest) {
      addToast(
        t('Failed to open the pending transaction. If this error persists please reject it.'),
        { type: 'error' }
      )
      return
    }

    requestsDispatch({
      type: 'method',
      params: {
        method: 'setCurrentUserRequestById',
        args: [pendingRequest.id]
      }
    })
  }, [simulatedAccountOp, visibleUserRequests, requestsDispatch, addToast, t])

  const textColor = useMemo(() => {
    if (!isPending) return theme.primaryText
    return pendingToBeSigned ? theme.warningText : theme.infoText
  }, [isPending, pendingToBeSigned, theme.primaryText, theme.warningText, theme.infoText])

  const shouldDisplayChange24h = typeof change24h === 'number' && Math.abs(change24h) >= 0.01

  const handlePress = useCallback(() => {
    if (rewardsStyle && onPress) {
      onPress()
      return
    }

    navigate(ROUTES.tokenDetails, { state: { tokenId } })
  }, [rewardsStyle, onPress, navigate, tokenId])

  const containerStyle = useMemo(
    () => [
      styles.container,
      {
        borderRadius: borderRadius || BORDER_RADIUS_PRIMARY,
        marginBottom: hasBottomSpacing ? SPACING_TY : 0,
        ...(rewardsStyle && {
          boxShadow: `0 ${isHovered ? 2 : 3}px 0 0 ${String(theme.primaryAccent)}`
        })
      },
      animStyle
    ],
    [
      styles.container,
      borderRadius,
      hasBottomSpacing,
      rewardsStyle,
      isHovered,
      theme.primaryAccent,
      animStyle
    ]
  )

  const balanceTooltipDataSet = useMemo(() => {
    if (isPrivacyModeEnabled) return undefined

    return createGlobalTooltipDataSet({
      id: `${tokenId}-balance`,
      content: String(isPending ? pendingBalance : balance)
    })
  }, [isPrivacyModeEnabled, tokenId, isPending, pendingBalance, balance])

  return (
    <AnimatedPressable
      testID={wrapperTestID || undefined}
      onPress={handlePress}
      style={containerStyle}
      {...bindAnim}
    >
      <View style={flexboxStyles.flex1}>
        <View style={[flexboxStyles.directionRow, flexboxStyles.flex1]}>
          <View style={[spacings.mrTy, flexboxStyles.justifyCenter]}>
            {rewardsStyle ? (
              <Image source={rewardsImage as any} style={{ width: 40, height: 40 }} />
            ) : (
              <TokenIcon
                withContainer
                address={address}
                chainId={chainId}
                onGasTank={onGasTank}
                containerHeight={40}
                containerWidth={40}
                width={32}
                height={32}
                networkSize={16}
              />
            )}
          </View>

          <View style={[flexboxStyles.flex1, spacings.mr]}>
            <View
              style={[
                flexboxStyles.flex1,
                flexboxStyles.directionRow,
                flexboxStyles.justifySpaceBetween,
                flexboxStyles.alignCenter
              ]}
            >
              <View style={spacings.mbMi}>
                <View style={[flexboxStyles.directionRow, flexboxStyles.alignCenter]}>
                  <Text
                    selectable
                    color={textColor}
                    fontSize={16}
                    weight="semiBold"
                    numberOfLines={1}
                    style={{ lineHeight: 22 }}
                  >
                    {symbol}
                  </Text>
                  <XWalletConversionTooltip
                    address={address}
                    chainId={chainId}
                    xWalletAmount={token.amount}
                    tooltipId={`dashboard-x-wallet-conversion-${tokenId}`}
                  />
                  <XWalletLegacyBadge
                    address={address}
                    chainId={chainId}
                    xWalletAmount={token.amount}
                    tooltipId={`dashboard-x-wallet-legacy-${tokenId}`}
                    testID="dashboard-x-wallet-legacy-badge"
                  />
                </View>
                <Text
                  selectable
                  fontSize={12}
                  weight="number_medium"
                  numberOfLines={1}
                  dataSet={balanceTooltipDataSet}
                  appearance="secondaryText"
                  testID={`token-balance-${tokenId}`}
                >
                  {privateValue(
                    isPending ? pendingBalanceFormatted : balanceFormatted,
                    isPrivacyModeEnabled
                  )}
                </Text>
              </View>
              {/* area for optional actions (Claim button etc) */}
              {extraActions}
            </View>
          </View>
          <View style={[flexboxStyles.alignEnd, flexboxStyles.justifyCenter, spacings.mbMi]}>
            <Text
              selectable
              fontSize={16}
              weight="number_bold"
              color={textColor}
              style={{ lineHeight: 22 }}
              testID={`token-usd-value-${tokenId}`}
            >
              {privateValue(
                isPending ? pendingBalanceUSDFormatted : balanceUSDFormatted,
                isPrivacyModeEnabled,
                8
              )}
            </Text>
            <View style={[flexboxStyles.directionRow, flexboxStyles.alignCenter]}>
              {shouldDisplayChange24h && (
                <Text
                  fontSize={12}
                  style={spacings.mlMi}
                  weight="number_medium"
                  appearance={change24h >= 0 ? 'successText' : 'errorText'}
                >
                  {change24hFormatted}
                </Text>
              )}
            </View>
          </View>
        </View>

        {isPending && (
          <View style={[{ marginLeft: SPACING_2XL + SPACING_TY }, spacings.mtSm]}>
            <View>
              {!!pendingToBeSigned && !!pendingToBeSignedFormatted && isPending && (
                <PendingBadge
                  amount={pendingToBeSigned}
                  amountFormatted={pendingToBeSignedFormatted}
                  label="awaiting signature"
                  testID={`token-awaiting-signature-${tokenId}`}
                  backgroundColor={theme.warningBackground}
                  textColor={theme.warningText}
                  Icon={BatchIcon}
                  borderColor="transparent"
                  hoverBorderColor={theme.warningText}
                  onPress={openPendingRequest}
                />
              )}

              {!!pendingToBeConfirmed && !!pendingToBeConfirmedFormatted && (
                <PendingBadge
                  amount={pendingToBeConfirmed}
                  amountFormatted={pendingToBeConfirmedFormatted}
                  label="confirming"
                  testID={`token-confirming-${tokenId}`}
                  backgroundColor={theme.infoBackground}
                  textColor={theme.infoText}
                  Icon={PendingToBeConfirmedIcon}
                />
              )}

              {!!pendingDeliveryAmount && !!pendingDeliveryFormatted && (
                <PendingBadge
                  amount={pendingDeliveryAmount}
                  amountFormatted={pendingDeliveryFormatted}
                  // Only CoW Swap orders take the sold tokens after the transaction, when they're filled
                  label={pendingDeliveryAmount > 0n ? t('on its way') : t('being swapped')}
                  backgroundColor={theme.infoBackground}
                  textColor={theme.infoText}
                  Icon={SwapAndBridgeIcon}
                  hoverBorderColor={theme.info400}
                  // The token can be on its way a moment before its routes reach the UI, and the
                  // badge only opens something once their sheet is there
                  onPress={sheetActiveRouteIds ? openPendingDeliverySheet : undefined}
                />
              )}
            </View>

            {!!pendingToBeSigned && !!pendingToBeSignedFormatted && isPending && (
              <View
                style={[
                  flexboxStyles.directionRow,
                  flexboxStyles.alignCenter,
                  spacings.phSm,
                  {
                    height: 30
                  }
                ]}
              >
                <Text
                  selectable
                  color={theme.successText}
                  weight="medium"
                  fontSize={12}
                  numberOfLines={1}
                >
                  {balanceLatestFormatted} {t('(Onchain)')}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
      {!!sheetActiveRouteIds && (
        <DashboardBannerBottomSheet
          id={`pending-delivery-${tokenId}`}
          activeRouteIds={sheetActiveRouteIds}
          sheetRef={pendingDeliverySheetRef}
          closeBottomSheet={closePendingDeliverySheet}
        />
      )}
    </AnimatedPressable>
  )
}

export default React.memo(BaseTokenItem)
