import React, { useCallback, useEffect, useMemo } from 'react'
import { View } from 'react-native'

import { HARDWARE_WALLET_DEVICE_NAMES } from '@ambire-common/consts/hardwareWallets'
import { ExternalKey } from '@ambire-common/interfaces/keystore'
import { HardwareWalletSigningRequest } from '@ambire-common/interfaces/signAccountOp'
import type { IrCall } from '@ambire-common/libs/humanizer/interfaces'
import AmbireDeviceIcon from '@common/assets/svg/AmbireDeviceIcon'
import AmbireIceBadgeIcon from '@common/assets/svg/AmbireIceBadgeIcon'
import DriveIcon from '@common/assets/svg/DriveIcon'
import GridPlusBadgeIcon from '@common/assets/svg/GridPlusBadgeIcon'
import LedgerBadgeIcon from '@common/assets/svg/LedgerBadgeIcon'
import ArrowRightIcon from '@common/assets/svg/ArrowRightIcon'
import OneKeyBadgeIcon from '@common/assets/svg/OneKeyBadgeIcon'
import PQ1BadgeIcon from '@common/assets/svg/PQ1BadgeIcon'
import TrezorBadgeIcon from '@common/assets/svg/TrezorBadgeIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import LatticeSigningPairing from '@common/modules/hardware-wallets/components/LatticeSigningPairing'
import SigningRequestDetails from '@common/modules/hardware-wallets/components/SigningRequestDetails'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { getUiType } from '@common/utils/uiType'

type Props = {
  keyType: ExternalKey['type']
  isVisible: boolean
  children?: React.ReactNode
  cancelReq?: () => void
  signingRequest?: HardwareWalletSigningRequest | null
  /** The transaction is signed together with an account upgrade (type 4) */
  isAccountUpgradeTransaction?: boolean
  /** The calls as Ambire humanized them on the sign screen */
  humanization?: IrCall[]
  /** Replaces "Sending signing request...", e.g. while waiting before the next request */
  statusText?: string
}

const iconByKeyType = {
  trezor: TrezorBadgeIcon,
  ambire: AmbireIceBadgeIcon,
  onekey: OneKeyBadgeIcon,
  ledger: LedgerBadgeIcon,
  lattice: GridPlusBadgeIcon,
  pq1: PQ1BadgeIcon
}

const { isTab } = getUiType()

const selectIsLatticeRequestShown = (state: AllControllersMappingType['LatticeController']) =>
  state.isRequestShown

const HardwareWalletSigningModal = ({
  keyType,
  isVisible,
  children,
  cancelReq,
  signingRequest,
  isAccountUpgradeTransaction,
  humanization,
  statusText
}: Props) => {
  const { t } = useTranslation()
  const { ref, open, close } = useSheetRef()
  const { theme } = useTheme()
  const { isCompactLayout, isNarrowWebLayout } = useCompactLayout()
  const { addToast } = useToast()
  const { state: isLatticeRequestShown } = useController(
    'LatticeController',
    selectIsLatticeRequestShown
  )

  useEffect(() => {
    if (isVisible) open()
    else close()
  }, [open, close, isVisible])

  const title = useMemo(() => {
    // Next to the title, the icon doesn't fit a narrow window (e.g. the side panel) and is cut off
    const Icon = isNarrowWebLayout
      ? undefined
      : keyType && iconByKeyType[keyType as keyof typeof iconByKeyType]
    const icon = Icon ? <Icon style={spacings.mlTy} width={32} height={32} /> : null
    const text = t('Sign with your {{deviceName}} device', {
      deviceName: HARDWARE_WALLET_DEVICE_NAMES[keyType]
    })

    // On native, and in the narrow web header, the title is rendered in a
    // <Text> that is not a flexbox container, so an icon nested directly in
    // it is baseline-aligned and ends up vertically misaligned with the
    // title. Wrapping the title in a centered <View> row makes flexbox
    // centering apply everywhere.
    return (
      <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyCenter]}>
        <Text fontSize={isMobile ? 18 : 20} weight="medium" style={{ flexShrink: 1 }}>
          {text}
        </Text>
        {icon}
      </View>
    )
  }, [keyType, t, isNarrowWebLayout])

  const deviceName = HARDWARE_WALLET_DEVICE_NAMES[keyType]

  const handleCancel = useCallback(() => {
    // The Lattice1 can't take a request it shows off its screen, so it stays there until the
    // user rejects it, and Ambire sends no other request until then
    if (keyType === 'lattice' && isLatticeRequestShown) {
      addToast(
        t(
          'Signing was cancelled in Ambire. Your Lattice1 still shows the request, so reject it on your Lattice1 too.'
        ),
        { type: 'info' }
      )
    }
    cancelReq?.()
  }, [keyType, isLatticeRequestShown, addToast, t, cancelReq])

  // The sheet can't be swiped away, so this is the way out when the device never answers
  const cancelButton = !!cancelReq && (
    <Button
      type="danger"
      text={t('Cancel request')}
      onPress={handleCancel}
      hasBottomSpacing={false}
      style={isCompactLayout ? undefined : spacings.mtLg}
    />
  )

  return (
    <BottomSheet
      id="hardware-wallet-signing-modal"
      // The modal is displayed in tab in swap and bridge
      type={!isTab ? 'bottom-sheet' : 'modal'}
      sheetRef={ref}
      shouldBeClosableOnDrag={false}
      autoOpen={isVisible}
      withBackdropBlur={false}
      containerInnerWrapperStyles={isTab ? { ...spacings.pv2Xl, ...spacings.ph2Xl } : {}}
      // On narrow screens the button is pinned to the bottom of the sheet, full width
      FooterComponent={
        isCompactLayout && !!cancelButton && <View style={spacings.ptSm}>{cancelButton}</View>
      }
    >
      <ModalHeader title={title} style={flexbox.justifyCenter} />
      <View
        style={[
          flexbox.alignSelfCenter,
          spacings.mbLg,
          flexbox.alignCenter,
          { width: '100%', maxWidth: 420 }
        ]}
      >
        {/* Asks to connect the Lattice1 first, or tells what to check, when signing waits for it */}
        <LatticeSigningPairing
          keyType={keyType}
          illustration={
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignSelfCenter,
                flexbox.alignCenter,
                spacings.mvXl
              ]}
            >
              <DriveIcon style={spacings.mrLg} />
              <View style={spacings.mrLg}>
                <ArrowRightIcon color={theme.successDecorative} />
                <ArrowRightIcon
                  color={theme.successDecorative}
                  style={[spacings.mtMi, { transform: [{ rotate: '180deg' }] }]}
                />
              </View>
              <AmbireDeviceIcon />
            </View>
          }
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbTy]}>
            <Text weight="regular" fontSize={20}>
              {statusText ?? t('Sending signing request...')}
            </Text>
          </View>
          {children}
          {!!signingRequest && (
            <SigningRequestDetails
              signingRequest={signingRequest}
              deviceName={deviceName}
              isAccountUpgradeTransaction={isAccountUpgradeTransaction}
              humanization={humanization}
            />
          )}
        </LatticeSigningPairing>
        {/* Outside the content, which the Lattice1 replaces while signing waits for it */}
        {!isCompactLayout && cancelButton}
      </View>
    </BottomSheet>
  )
}

export default React.memo(HardwareWalletSigningModal)
