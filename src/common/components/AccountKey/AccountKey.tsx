import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Animated, View, ViewStyle } from 'react-native'

import { AMBIRE_V1_QUICK_ACC_MANAGER } from '@ambire-common/consts/addresses'
import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import { isSmartAccount } from '@ambire-common/libs/account/account'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import CopyIcon from '@common/assets/svg/CopyIcon'
import DownArrowIcon from '@common/assets/svg/DownArrowIcon'
import ImportArrowIcon from '@common/assets/svg/ImportArrowIcon'
import UpArrowIcon from '@common/assets/svg/UpArrowIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import AccountKeyIcon from '@common/components/AccountKeyIcon'
import AccountKeyDetails from '@common/components/AccountKeysBottomSheet/AccountKeyDetails'
import Badge from '@common/components/Badge'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Dropdown from '@common/components/Dropdown'
import ExportKey from '@common/components/ExportKey'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import AccountRow from '@common/modules/account-select/components/Account'
import { isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useHover, { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_MI } from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { setStringAsync } from '@common/utils/clipboard'
import { getKeyDeviceName } from '@common/utils/keys'
import { getUiType } from '@common/utils/uiType'

export type AccountKeyType = {
  isImported: boolean
  addr: Key['addr']
  dedicatedToOneSA: Key['dedicatedToOneSA']
  type?: Key['type']
  meta?: Key['meta']
  label?: string
  onChains?: bigint[]
  /** False for an imported key of a type this device can't sign with (synced from another device) */
  isSupported?: boolean
}

/** The key a row's menu acts on */
export type AccountKeyMenuTarget = { addr: Key['addr']; type?: Key['type']; label?: string }

type Props = AccountKeyType & {
  isLast?: boolean
  style?: ViewStyle
  openAddAccountBottomSheet?: () => void
  showCopyAddr?: boolean
  account: Account
  keyIconColor?: string
  showExportImport?: boolean
  containerStyle?: ViewStyle
  tooltipContent?: string
  itemHeight?: number
  onExportKeyPress?: ({ addr, label }: { addr: string; label?: string }) => void
  /** Adds "Remove key" to the menu of imported keys */
  onRemoveKeyPress?: (key: AccountKeyMenuTarget) => void
  singleLineLabel?: boolean
  /**
   * Shows the key as a row of the account list: the name, the address below it, and a badge
   * that tells what the key is. With no name, the address is the title. A dedicated key also
   * shows its address
   */
  withNameAndAddress?: boolean
  /** The contact, account or key label to show above the address, with `withNameAndAddress` */
  name?: string
  /** The wallet account at the key's address, if there is one, with `withNameAndAddress` */
  ownerAccount?: Account
  /**
   * Whether the arrow that opens the key's details is shown. Without it, pressing the row still
   * opens them. On by default
   */
  withDetailsToggle?: boolean
}

const MENU_VALUES = { export: 'export', remove: 'remove' } as const

const { isPopup } = getUiType()
/** Short enough for the address to fit next to the options button */
const KEY_ADDRESS_MAX_LENGTH = 20
/** Shorter next to the Import button, which is wider than the options button */
const NOT_IMPORTED_KEY_ADDRESS_MAX_LENGTH = 16
/** The chain icons in the "Owner on" badge, as small as in the "Safe active on" badge */
const OWNER_CHAIN_ICON_SIZE = 14
const OWNER_CHAIN_ICON_OVERLAP = 5

/** The height of a key row, unless the caller sets `itemHeight` */
export const ACCOUNT_KEY_ITEM_HEIGHT = 48

// A compact view shows a full-width bottom sheet, so only a wider layout gets the minimum height.
// The popup is barely wider than the width cap, so the modal there takes the popup's full width
// instead of leaving a thin gap on each side
const WIDE_LAYOUT_SHEET_STYLE = {
  minHeight: 432,
  ...spacings.pvLg,
  ...(isPopup ? {} : { maxWidth: 432 })
}

const AccountKey: React.FC<Props> = ({
  label,
  addr,
  showCopyAddr = true,
  dedicatedToOneSA,
  isLast = false,
  type,
  isImported,
  style,
  containerStyle,
  openAddAccountBottomSheet,
  account,
  meta,
  keyIconColor,
  showExportImport = false,
  onChains,
  tooltipContent,
  itemHeight = ACCOUNT_KEY_ITEM_HEIGHT,
  onExportKeyPress,
  onRemoveKeyPress,
  singleLineLabel = false,
  isSupported = true,
  withNameAndAddress = false,
  name,
  ownerAccount,
  withDetailsToggle = true
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { addToast } = useToast()
  const { isCompactLayout } = useCompactLayout()

  const [bindKeyDetailsAnim, keyDetailsAnimStyles] = useCustomHover({
    property: 'bottom',
    values: { from: 0, to: -2 }
  })
  const { ref: sheetRefExportKey, open: openExportKey, close: closeExportKey } = useSheetRef()
  const [bindCopyIconAnim, copyIconAnimStyle] = useHover({
    preset: 'opacityInverted'
  })
  const fontSize = isPopup ? 13 : 16
  const isKeyAmbireV1 = addr === AMBIRE_V1_QUICK_ACC_MANAGER
  const canExportOrImportKey = showExportImport && !isKeyAmbireV1
  const [isShowingDetails, setIsShowingDetails] = useState<boolean>(false)
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 })

  // The row is what changes color on hover, so it takes the corners of the container, e.g.
  // none as a row of a card, for the hover to fill it
  const accountRowContainerStyle = useMemo(
    () => ({
      ...spacings.mb0,
      borderRadius: containerStyle?.borderRadius ?? BORDER_RADIUS_PRIMARY
    }),
    [containerStyle?.borderRadius]
  )

  const handleCopy = useCallback(async () => {
    try {
      await setStringAsync(addr)
      addToast(t('Key address copied to clipboard'), { type: 'success' })
    } catch {
      addToast(t('Could not copy the key address to the clipboard'), { type: 'error' })
    }
  }, [addr, addToast, t])

  const shortAddr = shortenAddress(addr, 13)

  const isInternal = !type || type === 'internal'
  const canExportKey = isImported && isInternal

  const reimportAccount = useCallback(() => {
    if (openAddAccountBottomSheet) openAddAccountBottomSheet()
  }, [openAddAccountBottomSheet])

  const handleExportKeyPress = useCallback(() => {
    if (onExportKeyPress) {
      onExportKeyPress({ addr, label })
      return
    }

    openExportKey()
  }, [addr, label, onExportKeyPress, openExportKey])

  const handleToggleDetails = useCallback(() => {
    setIsShowingDetails((p) => !p)
  }, [])

  // Hardware wallet keys never leave the device, so only private keys can be exported.
  // A Safe's keys are its owners, which are changed onchain from the owners edit screen. Its
  // owners' keys are exported or removed from the owner accounts themselves, so it has no menu.
  // Except for removing a key this device can't sign with, which the alert on the sign screen
  // sends the user here for
  const menuItems = useMemo(() => {
    const isSafeOwner = !!account.safeCreation
    const items: { label: string; value: string; style?: { color: string } }[] = []
    if (canExportKey && !isSafeOwner)
      items.push({ label: t('Export key'), value: MENU_VALUES.export })
    if (onRemoveKeyPress && (!isSafeOwner || !isSupported))
      items.push({
        label: t('Remove key'),
        value: MENU_VALUES.remove,
        style: { color: theme.errorDecorative as string }
      })
    return items
  }, [account.safeCreation, canExportKey, isSupported, onRemoveKeyPress, t, theme.errorDecorative])

  const handleMenuSelect = useCallback(
    ({ value }: { value: string }) => {
      if (value === MENU_VALUES.export) handleExportKeyPress()
      if (value === MENU_VALUES.remove) onRemoveKeyPress?.({ addr, type, label })
    },
    [addr, handleExportKeyPress, label, onRemoveKeyPress, type]
  )

  const networkIcons = !!onChains?.length && (
    <View style={[flexbox.directionRow, flexbox.alignCenter]}>
      {onChains.map((c, i) => (
        <NetworkIcon
          key={c}
          id={c.toString()}
          style={i === 0 ? { marginLeft: 0 } : { marginLeft: -11 }}
          size={20}
        />
      ))}
    </View>
  )
  const actionsSpacing = !!showExportImport && !isKeyAmbireV1 && spacings.mrSm
  // The owners of a Safe have details even when they are not imported, e.g. its networks
  const safeAccount = account.safeCreation ? account : undefined
  const hasDetails = !!canExportOrImportKey && (isImported || !!safeAccount)
  const hasDetailsToggle = hasDetails && withDetailsToggle
  // First in the row, like the expand arrow of the calls on the sign transaction screen
  const detailsToggle = (
    <AnimatedPressable
      onPress={handleToggleDetails}
      style={[flexbox.center, spacings.mrTy, { width: 28, height: 24 }]}
      accessibilityRole="button"
      accessibilityLabel={isShowingDetails ? t('Hide key details') : t('Show key details')}
      {...bindKeyDetailsAnim}
    >
      <Animated.View style={keyDetailsAnimStyles}>
        {isShowingDetails ? <UpArrowIcon /> : <DownArrowIcon />}
      </Animated.View>
    </AnimatedPressable>
  )
  // A smart account or a Safe in the wallet that owns another Safe has no key of its own, so
  // there is none to import
  const isOwnerSmartAccount = !isImported && isSmartAccount(ownerAccount)
  const keyActions = !!canExportOrImportKey && !isOwnerSmartAccount && (
    <View>
      {isImported ? (
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          {!!menuItems.length && (
            <View>
              <Dropdown
                data={menuItems}
                externalPosition={menuPosition}
                setExternalPosition={setMenuPosition}
                onSelect={handleMenuSelect}
                kebabIconProps={{ width: 24, height: 24 }}
                testID={`key-options-${addr}-${type}`}
              />
            </View>
          )}
        </View>
      ) : (
        <View
          // The compact row already leaves a gap after the address
          style={[flexbox.directionRow, flexbox.alignCenter, withNameAndAddress && spacings.mlSm]}
        >
          <Button
            onPress={reimportAccount}
            size="small"
            type="secondary"
            text={t('Import')}
            style={{ height: 32 }}
            hasBottomSpacing={false}
          >
            <ImportArrowIcon
              style={spacings.mlTy}
              color={theme.primaryAccent}
              width={16}
              height={16}
            />
          </Button>
        </View>
      )}
    </View>
  )

  // The key as an account, so it is shown like one: under the name it has in the wallet,
  // with the badge of its keys, or with only its address when it has no name
  const keyAsAccount = useMemo((): Account => {
    const rowLabel = dedicatedToOneSA ? t('(dedicated key)') : name || ''

    if (ownerAccount) {
      return { ...ownerAccount, preferences: { ...ownerAccount.preferences, label: rowLabel } }
    }

    return {
      addr,
      associatedKeys: [addr],
      initialPrivileges: [],
      creation: null,
      preferences: { label: rowLabel, pfp: addr }
    }
  }, [addr, dedicatedToOneSA, name, ownerAccount, t])
  // The key itself, not every key at its address, as e.g. a QR-based and an NFC key can share one
  const badgeKeys = useMemo(() => (isImported && type ? [{ type }] : undefined), [isImported, type])
  const renderKeyActions = () => keyActions
  const renderDetailsToggle = () => detailsToggle
  // Labeled, as the owner may be a Safe of the wallet, deployed on other chains than these
  const renderOwnerNetworksBadge = () =>
    !!onChains?.length && (
      <Badge type="info" style={{ columnGap: SPACING_MI, paddingRight: SPACING_MI }}>
        <Text fontSize={12} weight="medium" color={theme.infoText} numberOfLines={1}>
          {t('Owner on')}
        </Text>
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          {onChains.map((chainId, index) => (
            <NetworkIcon
              key={chainId}
              id={chainId.toString()}
              size={OWNER_CHAIN_ICON_SIZE}
              style={{ marginLeft: index ? -OWNER_CHAIN_ICON_OVERLAP : 0 }}
            />
          ))}
        </View>
      </Badge>
    )

  return (
    <View
      style={[
        {
          backgroundColor: theme.secondaryBackground,
          borderRadius: BORDER_RADIUS_PRIMARY,
          ...containerStyle
        },
        isLast ? spacings.mb0 : spacings.mbTy
      ]}
    >
      {withNameAndAddress ? (
        <AccountRow
          account={keyAsAccount}
          withSettings={false}
          // Pressing anywhere on the row opens the details, not only on the arrow
          isSelectable={hasDetails}
          onSelect={hasDetails ? handleToggleDetails : undefined}
          renderLeftChildren={hasDetailsToggle ? renderDetailsToggle : undefined}
          switchAccountOnPress={false}
          withBalance={false}
          maxAccountAddrLength={
            // Without the Import button next to it, there is room for the whole address
            isImported || isOwnerSmartAccount
              ? KEY_ADDRESS_MAX_LENGTH
              : NOT_IMPORTED_KEY_ADDRESS_MAX_LENGTH
          }
          renderRightChildren={renderKeyActions}
          // On mobile the copy button would sit next to the key's menu, so the menu is left alone
          withCopy={isWeb}
          renderExtraBadges={renderOwnerNetworksBadge}
          withAccountStatus={false}
          badgeKeys={badgeKeys}
          containerStyle={accountRowContainerStyle}
        />
      ) : (
        <View
          style={[
            spacings.phSm,
            spacings.pvTy,
            flexbox.directionRow,
            flexbox.justifySpaceBetween,
            flexbox.alignCenter,
            flexbox.flex1,
            { minHeight: itemHeight },
            style
          ]}
        >
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              singleLineLabel && { flex: 1, minWidth: 0 },
              actionsSpacing
            ]}
          >
            {hasDetailsToggle && detailsToggle}
            {!!isImported && (
              <View style={spacings.mrMi}>
                <AccountKeyIcon iconSize={24} type={type || 'internal'} color={keyIconColor} />
              </View>
            )}

            <>
              <View
                style={singleLineLabel && { flex: 1, minWidth: 0 }}
                dataSet={createGlobalTooltipDataSet({
                  id: `key-${addr}-${type}-tooltip`,
                  content: tooltipContent ?? addr
                })}
              >
                <Text
                  color={dedicatedToOneSA ? theme.infoDecorative : theme.primaryText}
                  fontSize={fontSize - 1}
                  weight={dedicatedToOneSA ? 'semiBold' : 'regular'}
                  numberOfLines={singleLineLabel ? 1 : undefined}
                  ellipsizeMode={singleLineLabel ? 'middle' : undefined}
                  style={[
                    label || isImported ? spacings.mlMi : {},
                    // Reduce the letter spacing as a hack to be able to fit all elements
                    // on the row, even for the extreme case when the key label is max length
                    dedicatedToOneSA && { letterSpacing: -0.2 }
                  ]}
                >
                  {dedicatedToOneSA ? t('(dedicated key)') : label ? `${label}` : shortAddr}
                </Text>
              </View>
              {!!showCopyAddr && (
                <AnimatedPressable
                  style={[spacings.mlMi, copyIconAnimStyle]}
                  onPress={handleCopy}
                  {...bindCopyIconAnim}
                >
                  <CopyIcon
                    width={fontSize + 2}
                    height={fontSize + 2}
                    color={theme.secondaryText}
                  />
                </AnimatedPressable>
              )}
              {!!networkIcons && <View style={spacings.mlTy}>{networkIcons}</View>}
            </>
          </View>

          {keyActions}
        </View>
      )}
      {!!isImported && !isSupported && (
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            spacings.phSm,
            spacings.mbTy,
            { marginTop: -SPACING_MI }
          ]}
        >
          <WarningIcon width={14} height={14} color={theme.warningText} />
          <Text fontSize={12} weight="medium" color={theme.warningText} style={spacings.mlMi}>
            {t("{{device}} key can't sign on this device", {
              device: type ? getKeyDeviceName(type) : ''
            })}
          </Text>
        </View>
      )}
      {!!isKeyAmbireV1 && (
        <View style={[spacings.phSm, spacings.mbTy]}>
          <Text appearance="secondaryText" weight="medium" fontSize={14} numberOfLines={2}>
            {t('(Email signers cannot be imported in Ambire v2)')}
          </Text>
        </View>
      )}
      {!!isShowingDetails && (
        <AccountKeyDetails
          details={{ type, addr, label, isImported, meta, dedicatedToOneSA, onChains }}
          safeAccount={safeAccount}
        />
      )}
      {!onExportKeyPress && (
        <BottomSheet
          sheetRef={sheetRefExportKey}
          id="confirm-password-bottom-sheet"
          type={isWeb ? 'modal' : 'bottom-sheet'}
          closeBottomSheet={closeExportKey}
          scrollViewProps={isWeb ? { contentContainerStyle: { flex: 1 } } : undefined}
          containerInnerWrapperStyles={{ flex: 1 }}
          style={isCompactLayout ? undefined : WIDE_LAYOUT_SHEET_STYLE}
        >
          <ExportKey
            account={account}
            keyAddr={addr}
            keyLabel={label}
            onBackButtonPress={closeExportKey}
          />
        </BottomSheet>
      )}
    </View>
  )
}

export default React.memo(AccountKey)
