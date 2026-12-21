import React, { useCallback, useMemo, useState } from 'react'
import { View, ViewStyle } from 'react-native'

import BadgeWithPreset from '@common/components/BadgeWithPreset'
import Dropdown, { DropdownItem, MENU_ICONS } from '@common/components/Dropdown'
import EditAccountNameBottomSheet from '@common/components/EditAccountNameBottomSheet'
import PrivacyPoolsAccountAvatar from '@common/components/PrivacyPoolsAccountAvatar'
import PrivacyPoolsAccountIdentity from '@common/components/PrivacyPoolsAccountIdentity'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import { PrivacyPoolsAccountDisplay } from '@common/hooks/usePrivacyPoolsAccounts'
import useTheme from '@common/hooks/useTheme'
import getAccountStyles, {
  ACCOUNT_AVATAR_SIZE,
  ACCOUNT_SELECT_ACCOUNT_HEIGHT
} from '@common/modules/account-select/components/Account/styles'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectMainStatuses = (state: AllControllersMappingType['MainController']) => state.statuses

type Props = {
  account: PrivacyPoolsAccountDisplay
  isSelected?: boolean
  /** Selects the account on press. Without it the row is display-only. */
  onSelect?: (seedId: string) => void
  /** Adds a "Remove account" option to the row's menu. */
  onRemove?: (account: PrivacyPoolsAccountDisplay) => void
  /** Adds a "Rename" option to the row's menu - like the menu of a settings `Account` row */
  withRename?: boolean
  containerStyle?: ViewStyle
}

const RENAME_OPTION_VALUE = 'rename'
const REMOVE_OPTION_VALUE = 'remove'

/**
 * `Account` for a Privacy Pools account, with the same layout, height and selected state so both
 * fit one list. It shows no balance: that is known only once the account is opened and synced.
 */
const PrivacyPoolsAccountRow = ({
  account,
  isSelected = false,
  onSelect,
  onRemove,
  withRename = false,
  containerStyle
}: Props) => {
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getAccountStyles)
  const { state: mainStatuses, dispatch: mainDispatch } = useController(
    'MainController',
    selectMainStatuses
  )
  const { dispatchAndWait: privacyPoolsDispatchAndWait } = useController('PrivacyPoolsController')
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    // The same as the regular account
    values: { from: theme.primaryBackground, to: theme.hoverBackground }
  })

  // The same as the selected regular account
  const selectedStyle = useMemo(
    () => ({ backgroundColor: theme.accentTint, borderColor: theme.primaryAccent }),
    [theme.primaryAccent, theme.accentTint]
  )

  const [dropdownPosition, setDropdownPosition] = useState({ x: 0, y: 0 })
  // Mounted only while open, as a list renders one row per account
  const [isRenameSheetMounted, setIsRenameSheetMounted] = useState(false)
  const unmountRenameSheet = useCallback(() => setIsRenameSheetMounted(false), [])

  // The account has no address of its own, so its recovery phrase tells it apart
  const sourceText = t('From {{seedLabel}}', { seedLabel: account.sourceLabel })
  const identity = useMemo(
    () => <PrivacyPoolsAccountIdentity sourceText={sourceText} />,
    [sourceText]
  )

  const handleSaveName = useCallback(
    async (name: string) => {
      await privacyPoolsDispatchAndWait({
        type: 'method',
        params: { method: 'updateAccountLabel', args: [account.seedId, name] }
      })
    },
    [account.seedId, privacyPoolsDispatchAndWait]
  )

  const handlePress = useCallback(() => {
    if (!onSelect) return

    if (!isSelected) {
      mainDispatch({
        type: 'method',
        params: { method: 'selectPrivacyPoolsAccount', args: [account.seedId] }
      })
    }

    onSelect(account.seedId)
  }, [account.seedId, isSelected, mainDispatch, onSelect])

  const menuOptions = useMemo(
    (): DropdownItem[] => [
      ...(withRename
        ? [{ label: t('Rename'), value: RENAME_OPTION_VALUE, icon: MENU_ICONS.rename }]
        : []),
      ...(onRemove
        ? [
            {
              label: t('Remove account'),
              value: REMOVE_OPTION_VALUE,
              icon: MENU_ICONS.remove,
              isDestructive: true
            }
          ]
        : [])
    ],
    [onRemove, t, withRename]
  )

  const handleMenuSelect = useCallback(
    (item: { value: string }) => {
      if (item.value === RENAME_OPTION_VALUE) setIsRenameSheetMounted(true)
      if (item.value === REMOVE_OPTION_VALUE) onRemove?.(account)
    },
    [account, onRemove]
  )

  return (
    <AnimatedPressable
      disabled={!onSelect || mainStatuses.selectAccount !== 'INITIAL'}
      onPress={handlePress}
      {...(onSelect ? bindAnim : {})}
      testID="privacy-pools-account"
      style={[
        styles.accountContainer,
        containerStyle,
        { minHeight: ACCOUNT_SELECT_ACCOUNT_HEIGHT },
        // @ts-expect-error: Web style
        onSelect ? animStyle : { cursor: 'default' },
        onSelect && isSelected && selectedStyle
      ]}
    >
      <View style={flexbox.flex1}>
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          <PrivacyPoolsAccountAvatar size={ACCOUNT_AVATAR_SIZE} style={spacings.mrTy} />
          <View style={[flexbox.flex1, flexbox.justifyCenter]}>
            {/* Renamed from the menu, so the name shows no pencil of its own */}
            <Text
              fontSize={withRename ? 16 : 14}
              weight="medium"
              numberOfLines={1}
              style={styles.label}
            >
              {account.label}
            </Text>
            <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
              {sourceText}
            </Text>
          </View>
          {menuOptions.length > 0 && (
            <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mlTy]}>
              <Dropdown
                // Grey on the white row, white on the accent tint of the selected one
                buttonSurface={isSelected ? 'filled' : 'white'}
                data={menuOptions}
                externalPosition={dropdownPosition}
                setExternalPosition={setDropdownPosition}
                onSelect={handleMenuSelect}
              />
            </View>
          )}
        </View>
        {isRenameSheetMounted && (
          <EditAccountNameBottomSheet
            identity={identity}
            currentName={account.label}
            onSave={handleSaveName}
            onClosed={unmountRenameSheet}
            testID={`privacy-pools-account-name-${account.seedId}`}
          />
        )}
        <View style={styles.separator} />
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          <BadgeWithPreset preset="privacy-pools" withRightSpacing={false} />
        </View>
      </View>
    </AnimatedPressable>
  )
}

export default React.memo(PrivacyPoolsAccountRow)
