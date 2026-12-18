import { memo, RefObject, useCallback, useMemo } from 'react'
import { View } from 'react-native'

import BungeeLogo from '@common/assets/svg/BungeeLogo'
import CowSwapLogo from '@common/assets/svg/CowSwapLogo'
import LiFiLogo from '@common/assets/svg/LiFiLogo'
import ShieldCheckFilledIcon from '@common/assets/svg/ShieldCheckFilledIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import UniswapLogo from '@common/assets/svg/UniswapLogo'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import FatToggle from '@common/components/FatToggle'
import GroupedToggleRow, { GROUPED_CARD_STYLE } from '@common/components/GroupedToggleRow'
import HeaderButton from '@common/components/HeaderButton'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { FLEXIBLE_PILL_RADIUS, getIconTileRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { SwapProviderInfo } from '@ambire-common/interfaces/swapAndBridge'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const SHEET_STYLE = isWeb ? { width: '100%' as const, maxWidth: 480 } : undefined
const COW_SWAP_PROVIDER_ID = 'cowswap'
// Wide enough for the Bungee and LI.FI logos
const ICON_TILE_WIDTH = 64
const ICON_TILE_STYLE = {
  width: ICON_TILE_WIDTH,
  height: 40,
  // A protocol logo tile: 28% of its 40 height
  borderRadius: getIconTileRadius(40),
  ...flexbox.center
}
const ROW_STYLE = { columnGap: SPACING_SM }

const selectSwapProviders = (state: AllControllersMappingType['SwapAndBridgeController']) =>
  state.swapProviders
const selectDisabledSwapProviderIds = (
  state: AllControllersMappingType['SwapAndBridgeController']
) => state.disabledSwapProviderIds

const ProviderIconComponent = ({ providerId }: { providerId: SwapProviderInfo['id'] }) => {
  if (providerId === 'socket' || providerId === 'socketv3') {
    return <BungeeLogo width={56.7} height={11.2} />
  }
  if (providerId === 'uniswap') return <UniswapLogo width={24} height={24} />
  if (providerId === 'lifi') return <LiFiLogo width={45} height={16} />
  if (providerId === 'cowswap') return <CowSwapLogo width={24} height={24} />

  return null
}

const ProviderIcon = memo(ProviderIconComponent)

const ProviderRowComponent = ({
  provider,
  isEnabled,
  setProviderEnabled,
  isGrouped,
  isFirst
}: {
  provider: SwapProviderInfo
  isEnabled: boolean
  setProviderEnabled: (providerId: SwapProviderInfo['id'], isEnabled: boolean) => void
  isGrouped: boolean
  isFirst: boolean
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const onValueChange = useCallback(
    (nextIsEnabled: boolean) => setProviderEnabled(provider.id, nextIsEnabled),
    [provider.id, setProviderEnabled]
  )
  const toggleTestID = `swap-provider-${provider.id}-toggle`

  if (isGrouped) {
    const isCowSwap = provider.id === COW_SWAP_PROVIDER_ID

    return (
      <GroupedToggleRow
        icon={<ProviderIcon providerId={provider.id} />}
        iconTileWidth={ICON_TILE_WIDTH}
        title={provider.name}
        subtitle={isCowSwap ? undefined : t('No MEV protection')}
        badge={
          isCowSwap && (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                flexbox.alignSelfStart,
                spacings.mtMi,
                spacings.phTy,
                {
                  backgroundColor: theme.successBackground,
                  // A 22 pill, the height of a badge
                  height: 22,
                  borderRadius: FLEXIBLE_PILL_RADIUS
                }
              ]}
            >
              <ShieldCheckFilledIcon width={10} height={12} color={theme.successText} />
              <Text fontSize={12} weight="medium" color={theme.successText} style={spacings.mlMi}>
                {t('MEV protected')}
              </Text>
            </View>
          )
        }
        isFirst={isFirst}
        isOn={isEnabled}
        onToggle={onValueChange}
        toggleTestID={toggleTestID}
      />
    )
  }

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm, ROW_STYLE]}>
      <View style={[ICON_TILE_STYLE, { backgroundColor: theme.primaryBackground }]}>
        <ProviderIcon providerId={provider.id} />
      </View>
      <View style={flexbox.flex1}>
        <Text fontSize={16} weight="medium">
          {provider.name}
        </Text>
        {provider.id !== COW_SWAP_PROVIDER_ID && (
          <Text fontSize={12} appearance="tertiaryText">
            {t('No MEV protection')}
          </Text>
        )}
        {provider.id === COW_SWAP_PROVIDER_ID && (
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              flexbox.alignSelfStart,
              spacings.mtMi,
              spacings.phTy,
              {
                // A 22 pill, the height of a badge
                height: 22,
                borderRadius: FLEXIBLE_PILL_RADIUS,
                backgroundColor: theme.accentTint,
                borderColor: hexToRgba(theme.primaryAccent, 0.4),
                borderWidth: 1
              }
            ]}
          >
            <ShieldCheckFilledIcon width={10} height={12} color={theme.primaryAccent} />
            <Text fontSize={12} weight="medium" color={theme.primaryAccent} style={spacings.mlMi}>
              {t('MEV protected')}
            </Text>
          </View>
        )}
      </View>
      <FatToggle
        testID={toggleTestID}
        isOn={isEnabled}
        onToggle={onValueChange}
        trackStyle={spacings.mr0}
      />
    </View>
  )
}

const ProviderRow = memo(ProviderRowComponent)

const ProviderSettingsButtonComponent = ({ onPress }: { onPress: () => void }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  return (
    <HeaderButton
      icon={<SettingsIcon width={24} height={24} color={theme.primaryText} />}
      accessibilityLabel={t('Swap provider settings')}
      onPress={onPress}
      testID="swap-provider-settings-button"
    />
  )
}

export const ProviderSettingsButton = memo(ProviderSettingsButtonComponent)

const SwapProviderSettingsComponent = ({
  isGrouped = false
}: {
  /** All providers in one card, each logo on a tile and the rows split by a line. */
  isGrouped?: boolean
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: swapProviders, dispatch: swapAndBridgeDispatch } = useController(
    'SwapAndBridgeController',
    selectSwapProviders
  )
  const { state: disabledSwapProviderIds } = useController(
    'SwapAndBridgeController',
    selectDisabledSwapProviderIds
  )

  const setProviderEnabled = useCallback(
    (providerId: SwapProviderInfo['id'], isEnabled: boolean) => {
      swapAndBridgeDispatch({
        type: 'method',
        params: { method: 'setSwapProviderEnabled', args: [providerId, isEnabled] }
      })
    },
    [swapAndBridgeDispatch]
  )

  return (
    <>
      <Text fontSize={isGrouped ? 13 : 14} appearance="secondaryText" style={spacings.mbTy}>
        {isGrouped
          ? t('Choose who can suggest routes for your swaps and bridges.')
          : t('Choose your providers for suggesting swap and bridge routes.')}
      </Text>
      <View
        style={
          isGrouped && [
            GROUPED_CARD_STYLE,
            // Filled like the account rows, so the card's edges show in the sheet
            { backgroundColor: theme.secondaryBackground }
          ]
        }
      >
        {swapProviders.map((provider: SwapProviderInfo, index: number) => (
          <ProviderRow
            key={provider.id}
            provider={provider}
            isEnabled={!disabledSwapProviderIds.includes(provider.id)}
            setProviderEnabled={setProviderEnabled}
            isGrouped={isGrouped}
            isFirst={index === 0}
          />
        ))}
      </View>
    </>
  )
}

export const SwapProviderSettings = memo(SwapProviderSettingsComponent)

const ProviderSettingsBottomSheet = ({
  sheetRef,
  closeBottomSheet
}: {
  sheetRef: RefObject<SheetRef | null>
  closeBottomSheet: () => void
}) => {
  const { t } = useTranslation()

  const headerComponent = useMemo(
    () => <ModalHeader title={t('Swap providers')} handleClose={closeBottomSheet} />,
    [closeBottomSheet, t]
  )

  return (
    <BottomSheet
      id="swap-provider-settings"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      adjustToContentHeight
      HeaderComponent={headerComponent}
      style={SHEET_STYLE}
    >
      <SwapProviderSettings isGrouped />
    </BottomSheet>
  )
}

export default memo(ProviderSettingsBottomSheet)
