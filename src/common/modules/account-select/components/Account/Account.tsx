import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View, ViewStyle } from 'react-native'

import { Account as AccountInterface } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import { canBecomeSmarter } from '@ambire-common/libs/account/account'
import CopyIcon from '@common/assets/svg/CopyIcon'
import AccountAddress from '@common/components/AccountAddress'
import { ReceiveButton } from '@common/components/AccountAddress/AccountAddress'
import AccountBadges from '@common/components/AccountBadges'
import AccountKeysBadge from '@common/components/AccountKeysBadge'
import Avatar from '@common/components/Avatar'
import Badge from '@common/components/Badge'
import Dropdown, { DropdownItem, MENU_ICONS } from '@common/components/Dropdown'
import EditAccountNameBottomSheet from '@common/components/EditAccountNameBottomSheet'
import IconButton, { ICON_BUTTON_SIZES, IconButtonSurface } from '@common/components/IconButton'
import EditableAccountName from '@common/components/EditableAccountName'
import NetworkIcon from '@common/components/NetworkIcon'
import PendingRequestsBadge from '@common/components/PendingRequestsBadge'
import SafeSignerBadges from '@common/components/SafeSignerBadges'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useAccountKeys from '@common/hooks/useAccountKeys'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import usePendingRequestsCount from '@common/hooks/usePendingRequestsCount'
import useNavigation from '@common/hooks/useNavigation'
import useReverseLookup from '@common/hooks/useReverseLookup'
import useSafeDeployedChainIds from '@common/hooks/useSafeDeployedChainIds'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import { playHaptic } from '@common/services/haptics'
import spacings, { SPACING_MI } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { setStringAsync } from '@common/utils/clipboard'
import measureLayoutSync from '@common/utils/measureLayoutSync'

import { BalanceBadge, SelectedAccountBalanceBadge } from './AccountBalanceBadge'
import getStyles, { ACCOUNT_AVATAR_SIZE, ACCOUNT_SELECT_ACCOUNT_HEIGHT } from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const NAME_TEXT_PROPS = { weight: 'medium' } as const
/** The chain icons in the Safe badge, smaller than in the account picker to fit in a badge */
const SAFE_CHAIN_ICON_SIZE = 14
const SAFE_CHAIN_ICON_OVERLAP = 5
const SAFE_CHAIN_ICON_LOGO_SCALE = (SAFE_CHAIN_ICON_SIZE - 2) / SAFE_CHAIN_ICON_SIZE
const MAX_SAFE_CHAIN_ICONS = 7

const selectSelectAccountStatus = (state: AllControllersMappingType['MainController']) =>
  state.statuses.selectAccount
const selectSelectedAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account
const selectIsPrivacyModeEnabled = (state: AllControllersMappingType['WalletStateController']) =>
  state.isPrivacyModeEnabled

const Account = ({
  account,
  onSelect,
  maxAccountAddrLength = 42,
  withSettings = true,
  isSelectable = true,
  withKeyType = true,
  renderLeftChildren,
  renderRightChildren,
  renderBadgesEndChildren,
  renderExtraBadges,
  inverseInteractionColors = false,
  options = {
    withOptionsButton: false
  },
  containerStyle,
  withReceive = false,
  withCopy = true,
  switchAccountOnPress = true,
  withBalance = true,
  withSafeSignerBadges = false,
  isOnSecondaryBackground = false,
  isOnPage = false,
  withBadges = true,
  withAccountStatus = true,
  badgeKeys,
  onExtraHeightChange,
  searchToHighlight
}: {
  account: AccountInterface
  onSelect?: (addr: string) => void
  maxAccountAddrLength?: number
  withSettings?: boolean
  isSelectable?: boolean
  inverseInteractionColors?: boolean
  withKeyType?: boolean
  /** Rendered before the avatar, e.g. a checkbox when the row is pickable */
  renderLeftChildren?: () => React.ReactNode
  renderRightChildren?: () => React.ReactNode
  /**
   * Rendered at the end of the badges row, centered under the last action, e.g. the arrow that
   * opens the details of a key, so it does not crowd the copy button on mobile
   */
  renderBadgesEndChildren?: () => React.ReactNode
  /** Rendered after the other badges, e.g. the networks a key is a Safe owner on */
  renderExtraBadges?: () => React.ReactNode
  options?: {
    withOptionsButton?: boolean
    markSelected?: boolean
    setAccountToImportOrExport?: React.Dispatch<React.SetStateAction<AccountInterface | null>>
    setAccountSettingsAccount?: (account: AccountInterface) => void
    setAccountToRemove?: React.Dispatch<React.SetStateAction<AccountInterface | null>>
  }
  containerStyle?: ViewStyle
  withReceive?: boolean
  withCopy?: boolean
  /** Set to false when pressing the row means something else than switching to it */
  switchAccountOnPress?: boolean
  withBalance?: boolean
  /** Whether to tell which of the user's Safe accounts the account is a signer of */
  withSafeSignerBadges?: boolean
  /**
   * For a row that is not selectable and sits on a card in the secondary background, so it
   * gets a card of its own in the primary one
   */
  isOnSecondaryBackground?: boolean
  /** For a row that sits straight on the page, so it is drawn as a white card on it */
  isOnPage?: boolean
  /** Set to false to show only the avatar, the label and the address, without the badges row */
  withBadges?: boolean
  /**
   * Set to false where the row stands for a key of another account, e.g. an owner of a Safe, so
   * it leaves out this account's own pending requests and the chains its Safe is deployed on
   */
  withAccountStatus?: boolean
  /**
   * The keys the key badge names, in place of the account's own, e.g. the one key a row of the
   * keys list stands for, as other kinds of keys can share its address
   */
  badgeKeys?: Pick<Key, 'type'>[]
  /**
   * Called with how much taller than `ACCOUNT_SELECT_ACCOUNT_HEIGHT` the row is, mostly because
   * its badges wrapped, so a list that lays its rows out by height can make room for it. Such a
   * row is never shorter, so the rows the list has not rendered yet are where it expects them.
   */
  onExtraHeightChange?: (addr: string, extraHeight: number) => void
  /** The accounts list search, whose match at the start or the end of the address is shown in bold */
  searchToHighlight?: string
}) => {
  const { addr, preferences } = account
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getStyles)
  const { addToast } = useToast()
  const { navigate } = useNavigation()
  const { state: selectAccountStatus, dispatch: mainDispatch } = useController(
    'MainController',
    selectSelectAccountStatus
  )
  const { state: selectedAccount } = useController(
    'SelectedAccountController',
    selectSelectedAccount
  )
  const selectBalance = useMemo(
    () => (state: AllControllersMappingType['SelectedAccountController']) =>
      state.balanceByAccounts[addr] ?? null,
    [addr]
  )
  const { state: balance } = useController('SelectedAccountController', selectBalance)
  const isSelectedAccount = selectedAccount?.addr === addr
  const { state: isPrivacyModeEnabled } = useController(
    'WalletStateController',
    selectIsPrivacyModeEnabled
  )
  const { dispatchAndWait: accountsDispatchAndWait } = useController('AccountsController')
  const reverseLookup = useReverseLookup({ address: addr, privacyUpdateMode: 'never' })
  const accountKeys = useAccountKeys(account)
  // The web's inverse rows turn one step lighter on hover, the rest one step darker
  const getHoverBackground = () => {
    if (!inverseInteractionColors) return theme.hoverBackground

    return isOnPage ? theme.secondaryBackground : theme.primaryBackground
  }
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      // A card one step off what it sits on, so its edges show: white on the page, grey in a sheet
      from: isOnPage ? theme.primaryBackground : theme.secondaryBackground,
      to: getHoverBackground()
    }
  })

  const [dropdownPosition, setDropdownPosition] = useState({ x: 0, y: 0 })
  // Mounted only while open, as the screen renders one row per account
  const [isRenameSheetMounted, setIsRenameSheetMounted] = useState(false)
  const unmountRenameSheet = useCallback(() => setIsRenameSheetMounted(false), [])

  const safeDeployedChainIds = useSafeDeployedChainIds(account)
  const pendingRequestsCount = usePendingRequestsCount(account)

  /**
   * The badges wrap one by one onto more lines when they do not fit next to each other, so
   * the row takes the height its content needs. Lists that lay their rows out by height are
   * told how far that is from `ACCOUNT_SELECT_ACCOUNT_HEIGHT`.
   */
  const contentRef = useRef<View>(null)
  const contentHeightRef = useRef<View>(null)
  const [contentHeight, setContentHeight] = useState<number | null>(null)
  // What the row adds around its content, which its height is worked out from
  const containerVerticalInsets = useMemo(() => {
    const { paddingTop, paddingBottom, paddingVertical, padding, borderWidth } = StyleSheet.flatten(
      [styles.accountContainer, containerStyle]
    )
    const toNumber = (value: unknown) => (typeof value === 'number' ? value : 0)

    return (
      toNumber(paddingTop ?? paddingVertical ?? padding) +
      toNumber(paddingBottom ?? paddingVertical ?? padding) +
      2 * toNumber(borderWidth)
    )
  }, [containerStyle, styles.accountContainer])

  /**
   * Measured in a layout effect rather than on layout, so that a list that positions its
   * rows by height has this one's before it is painted, instead of jumping to it.
   * Skipped when no list asks for it, as the measuring is synchronous and costs every row
   * a render more.
   */
  const updateContentHeight = useCallback(() => {
    if (!onExtraHeightChange) return

    // Relative to the row's content, as the native measuring needs an ancestor
    const content = measureLayoutSync(contentHeightRef.current, contentRef.current)
    if (!content) return

    const height = Math.round(content.height)
    setContentHeight((prev) => (prev === height ? prev : height))
  }, [onExtraHeightChange])

  // Whenever what the badges show changes, as that may change how many lines they take. Anything
  // else that resizes the row is caught by the content's `onLayout`, at worst a frame later.
  useLayoutEffect(updateContentHeight, [
    updateContentHeight,
    account,
    accountKeys,
    balance,
    isPrivacyModeEnabled,
    pendingRequestsCount,
    safeDeployedChainIds,
    withBadges,
    withBalance,
    withKeyType,
    withSafeSignerBadges
  ])

  // Only once measured, as a list may remount the row when its height changes
  useLayoutEffect(() => {
    if (contentHeight === null) return

    onExtraHeightChange?.(
      addr,
      Math.max(0, contentHeight + containerVerticalInsets - ACCOUNT_SELECT_ACCOUNT_HEIGHT)
    )
  }, [addr, containerVerticalInsets, contentHeight, onExtraHeightChange])

  const selectAccount = useCallback(() => {
    if (options.setAccountToImportOrExport) {
      return
    }

    if (switchAccountOnPress && selectedAccount?.addr !== addr) {
      playHaptic('selection')
      mainDispatch({
        type: 'method',
        params: { method: 'selectAccount', args: [addr] }
      })
    }

    onSelect && onSelect(addr)
  }, [
    addr,
    mainDispatch,
    onSelect,
    selectedAccount,
    switchAccountOnPress,
    options.setAccountToImportOrExport
  ])

  const onSave = useCallback(
    async (value: string) => {
      await accountsDispatchAndWait({
        type: 'method',
        params: {
          method: 'updateAccountPreferences',
          args: [[{ addr, preferences: { label: value, pfp: preferences.pfp } }]]
        }
      })
    },
    [addr, accountsDispatchAndWait, preferences.pfp]
  )

  const onDropdownSelect = (item: { label: string; value: string }) => {
    if (item.value === 'rename') {
      setIsRenameSheetMounted(true)
      return
    }

    if (item.value === 'details') {
      navigate(WEB_ROUTES.receive, { state: { address: addr } })
      return
    }

    if (item.value === 'remove') {
      !!options.setAccountToRemove && options.setAccountToRemove(account)
      return
    }

    if (item.value === 'keys') {
      !!options.setAccountToImportOrExport && options.setAccountToImportOrExport(account)
      return
    }

    if (item.value === 'toSmarter') {
      !!options.setAccountSettingsAccount && options.setAccountSettingsAccount(account)
      return
    }

    if (item.value === 'deploySettings') {
      !!options.setAccountSettingsAccount && options.setAccountSettingsAccount(account)
    }
  }

  const submenu = useMemo(() => {
    if (!options.withOptionsButton) return []

    const add7702Option = canBecomeSmarter(account, accountKeys)
    const commonSubmenuOptions: DropdownItem[] = [
      account.safeCreation
        ? { label: t('Manage owners'), value: 'keys', icon: MENU_ICONS.owners }
        : { label: t('Manage keys'), value: 'keys', icon: MENU_ICONS.keys },
      { label: t('Remove account'), value: 'remove', icon: MENU_ICONS.remove, isDestructive: true }
    ]
    const settingsOption = account.safeCreation
      ? [{ label: t('Activation settings'), value: 'deploySettings', icon: MENU_ICONS.settings }]
      : add7702Option
        ? [{ label: t('Smart settings'), value: 'toSmarter', icon: MENU_ICONS.smartSettings }]
        : []

    return [
      { label: t('Rename'), value: 'rename', icon: MENU_ICONS.rename },
      { label: t('Details'), value: 'details', icon: MENU_ICONS.details },
      ...settingsOption,
      ...commonSubmenuOptions
    ]
  }, [account, accountKeys, options.withOptionsButton, t])

  const handleCopy = async () => {
    try {
      await setStringAsync(addr)
      addToast(t('Address copied to clipboard'))
    } catch {
      addToast(t('Failed to copy address'))
    }
  }

  // The row's buttons are one step off its background
  const getButtonSurface = (): IconButtonSurface => {
    if (isOnSecondaryBackground && !isSelectable) return 'white'
    // Turns from grey to white on hover, which only the web has
    if (inverseInteractionColors && isWeb) return 'changing'
    if (isOnPage) return 'white'
    return 'filled'
  }
  const buttonSurface = getButtonSurface()

  // With a menu, the name is renamed from it, so it shows no pencil of its own
  const label =
    !withSettings || options.withOptionsButton ? (
      // A read-only label needs no row around it, and this screen mounts one of
      // these per account. Settings rows keep the size of the name they rename
      <Text
        fontSize={withSettings ? 16 : 14}
        weight="medium"
        numberOfLines={1}
        style={styles.label}
      >
        {account.preferences.label}
      </Text>
    ) : (
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mrTy]}>
        <EditableAccountName
          account={account}
          name={account.preferences.label}
          onSave={onSave}
          textProps={NAME_TEXT_PROPS}
          buttonSurface={buttonSurface}
        />
      </View>
    )

  // With no label, e.g. a key that is not an account of the wallet, the address is the title
  const hasLabel = !!preferences.label

  const address = (
    <View style={[flexbox.directionRow, flexbox.alignCenter]}>
      <AccountAddress
        {...reverseLookup}
        containerStyle={spacings.pb0}
        address={addr}
        fontSize={hasLabel ? undefined : 14}
        plainAddressMaxLength={maxAccountAddrLength}
        // On web the copy button fits next to the address, unlike on mobile, where it
        // sits next to the account to keep the touch targets apart
        withCopy={isWeb && withCopy}
        withReceive={false}
        withUpdateEnsInTooltip={isSelectable}
        searchToHighlight={searchToHighlight}
      />
    </View>
  )

  const isMarkedSelected = isSelectable && !!options.markSelected && addr === selectedAccount?.addr

  // The balance, the keys badge and the other badges share the row below the avatar, at the full
  // width of the row, wrapping one by one
  const badges = (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.wrap,
        { columnGap: SPACING_MI, rowGap: SPACING_MI }
      ]}
    >
      {withBalance &&
        !isPrivacyModeEnabled &&
        (isSelectedAccount ? (
          <SelectedAccountBalanceBadge />
        ) : (
          balance !== null && <BalanceBadge balance={balance} />
        ))}
      {withAccountStatus && !!pendingRequestsCount && (
        <PendingRequestsBadge count={pendingRequestsCount} />
      )}
      {!!withKeyType &&
        (withAccountStatus && safeDeployedChainIds.length ? (
          // The Safe key badge, telling also which chains the Safe is deployed on
          <Badge
            type="secondaryAccent"
            style={{
              columnGap: SPACING_MI,
              // The chain icons at the end have room around them already
              paddingRight: SPACING_MI
            }}
          >
            <Text fontSize={12} weight="medium" color={theme.secondaryAccent400} numberOfLines={1}>
              {t('Safe active on')}
            </Text>
            <View style={[flexbox.directionRow, flexbox.alignCenter]}>
              {safeDeployedChainIds.slice(0, MAX_SAFE_CHAIN_ICONS).map((chainId, index, arr) => (
                // Overlapping like the chains an account is used on in the account picker
                <View
                  key={chainId}
                  style={{
                    marginLeft: index ? -SAFE_CHAIN_ICON_OVERLAP : 0,
                    zIndex: arr.length - index,
                    borderRadius: 50,
                    borderWidth: 1,
                    // Sets the overlapping icons apart in the color of the badge
                    borderColor: theme.secondaryAccent100,
                    // Filled like the ring, so the icon below does not show through where the
                    // edge of the icon and the ring's inner edge are rounded to different pixels
                    backgroundColor: theme.secondaryAccent100
                  }}
                >
                  <NetworkIcon
                    id={chainId}
                    size={SAFE_CHAIN_ICON_SIZE}
                    // Leaves 1px of the white circle around the logo, instead of a tenth of it
                    scale={SAFE_CHAIN_ICON_LOGO_SCALE}
                    style={{ backgroundColor: '#fff' }}
                  />
                </View>
              ))}
            </View>
          </Badge>
        ) : (
          <AccountKeysBadge
            account={account}
            accountKeys={badgeKeys || accountKeys}
            isOnSelectedRow={isMarkedSelected && !inverseInteractionColors}
          />
        ))}
      <AccountBadges
        accountData={account}
        accountKeys={accountKeys}
        withSpacing={false}
        withViewOnly={!withKeyType}
      />
      {withSafeSignerBadges && <SafeSignerBadges account={account} />}
      {renderExtraBadges && renderExtraBadges()}
    </View>
  )

  const actions = (
    <View style={[flexbox.directionRow, flexbox.alignCenter, !isMobile && spacings.mlTy]}>
      {renderRightChildren && renderRightChildren()}
      {!isWeb && withCopy && (
        <IconButton
          surface={buttonSurface}
          onPress={handleCopy}
          accessibilityLabel={t('Copy address')}
          icon={<CopyIcon width={20} height={20} color={theme.secondaryText} />}
        />
      )}
      {withReceive && <ReceiveButton address={addr} size="large" surface={buttonSurface} />}
      {!!options.withOptionsButton && (
        <Dropdown
          data={submenu}
          externalPosition={dropdownPosition}
          setExternalPosition={setDropdownPosition}
          onSelect={onDropdownSelect}
          buttonSurface={buttonSurface}
          testID={`account-options-${addr}`}
        />
      )}
      {isRenameSheetMounted && (
        <EditAccountNameBottomSheet
          account={account}
          currentName={account.preferences.label}
          onSave={onSave}
          onClosed={unmountRenameSheet}
        />
      )}
    </View>
  )

  // The background the avatar sits on, so the ring of its badge blends into it
  const getAvatarBadgeRingColor = () => {
    if (isMarkedSelected)
      return !inverseInteractionColors ? theme.accentTint : theme.primaryBackground
    // Animated, so that it changes along with the row on hover
    if (isSelectable) return animStyle.backgroundColor

    if (isOnSecondaryBackground || isOnPage) return theme.primaryBackground

    // Not interactive, the row has no background of its own and sits on its list's card
    return theme.secondaryBackground
  }

  return (
    <AnimatedPressable
      disabled={selectAccountStatus !== 'INITIAL'}
      onPress={selectAccount}
      {...(isSelectable ? bindAnim : {})}
      testID="account"
      style={[
        styles.accountContainer,
        containerStyle,
        !!onExtraHeightChange && { minHeight: ACCOUNT_SELECT_ACCOUNT_HEIGHT },
        // @ts-expect-error: Web style
        isSelectable ? animStyle : { cursor: 'default' },
        isOnSecondaryBackground && { backgroundColor: theme.primaryBackground },
        isMarkedSelected &&
          (!inverseInteractionColors
            ? { backgroundColor: theme.accentTint, borderColor: theme.primaryAccent }
            : { backgroundColor: theme.primaryBackground })
      ]}
    >
      <View
        ref={contentRef}
        onLayout={updateContentHeight}
        style={[flexbox.directionRow, flexbox.alignCenter]}
        testID={`account-${addr}`}
      >
        {/* As tall as the content, which the row's height is worked out from */}
        <View
          pointerEvents="none"
          ref={contentHeightRef}
          style={{ position: 'absolute', top: 0, bottom: 0, width: 0 }}
        />
        {/* Centered on the whole row, with the badges below the avatar rather than below it */}
        {renderLeftChildren && renderLeftChildren()}
        <View style={flexbox.flex1}>
          {/* The avatar and the actions are centered on the label and the address */}
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            <Avatar
              address={account.addr}
              pfp={account.preferences.pfp}
              smartAccountType={(account.creation && 'Ambire') || (account.safeCreation && 'Safe')}
              size={ACCOUNT_AVATAR_SIZE}
              typeBadgeRingColor={getAvatarBadgeRingColor()}
              showTooltip
            />
            <View style={[flexbox.flex1, flexbox.justifyCenter]}>
              {hasLabel && label}
              {address}
            </View>
            {actions}
          </View>
          {withBadges && (
            <>
              {/* A view rather than a border, as per-side borders can leave stray lines on native */}
              <View style={styles.separator} />
              {renderBadgesEndChildren ? (
                <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                  <View style={flexbox.flex1}>{badges}</View>
                  <View style={[flexbox.alignCenter, { width: ICON_BUTTON_SIZES.large }]}>
                    {renderBadgesEndChildren()}
                  </View>
                </View>
              ) : (
                badges
              )}
            </>
          )}
        </View>
      </View>
    </AnimatedPressable>
  )
}

export default React.memo(Account)
