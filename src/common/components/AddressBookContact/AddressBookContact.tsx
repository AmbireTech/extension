import React, { FC, useMemo } from 'react'
import { View, ViewStyle } from 'react-native'

import AccountAddress from '@common/components/AccountAddress'
import { ViewOnlyBadge } from '@common/components/AccountKeysBadge'
import Avatar from '@common/components/Avatar'
import Text from '@common/components/Text'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useReverseLookup from '@common/hooks/useReverseLookup'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_MI } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getConcentricRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import ManageContact from './ManageContact'
import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  address: string
  name?: string
  addressHighlight?: {
    prefix: number
    suffix: number
    color: 'errorText'
    differingFrom?: string
  }
  isManageable?: boolean
  isEditable?: boolean
  withCopy?: boolean
  plainAddressMaxLength?: number
  onPress?: () => void
  style?: ViewStyle
  testID?: string
  avatarSize?: number
  fontSize?: number
  isActive?: boolean
  /** Shows a "View-only" badge next to the name, for one of the user's accounts without keys */
  isViewOnly?: boolean
  /** A list search, whose match at the start or the end of the address is shown in bold */
  searchToHighlight?: string
}

const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts
const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

const AddressBookContact: FC<Props> = ({
  address,
  name,
  addressHighlight,
  isManageable,
  isEditable,
  withCopy = true,
  plainAddressMaxLength,
  onPress,
  testID,
  style = {},
  avatarSize,
  fontSize = 14,
  isActive = false,
  isViewOnly = false,
  searchToHighlight
}) => {
  const { isNarrowWebLayout } = useCompactLayout()
  const ContainerElement = onPress ? AnimatedPressable : View

  const { theme } = useTheme(getStyles)
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const { state: selectedAccount } = useController('SelectedAccountController', selectAccount)
  const reverseLookup = useReverseLookup({
    address,
    // This is needed because the component is rendered in AddressInput when a valid address
    // is entered. If the field contains an address (not an ENS name), then we do a reverse lookup,
    // instead of forward resolution. In this case, we want to keep the ENS name up to date,
    // but we must ensure we don't trigger it for every account in the account book list
    privacyUpdateMode: isActive ? 'whenStale' : 'never'
  })
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: theme.primaryBackground,
      to: theme.secondaryBackground
    }
  })
  const account = useMemo(() => {
    return accounts.find((acc) => acc.addr.toLowerCase() === address.toLowerCase())
  }, [accounts, address])

  const smartAccountType = useMemo(() => {
    if (account?.creation) return 'Ambire'
    if (account?.safeCreation) return 'Safe'
    return undefined
  }, [account])

  const displayTypeBadge = useMemo(() => {
    return !!account
  }, [account])

  return (
    <ContainerElement
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.flex1,
        flexbox.justifySpaceBetween,
        spacings.phTy,
        spacings.pvTy,
        // A row 4 in from the contact's card
        { borderRadius: getConcentricRadius(BORDER_RADIUS_CARD, SPACING_MI) },
        style,
        onPress && animStyle
      ]}
      onPress={onPress}
      {...(onPress ? bindAnim : {})}
      testID={testID}
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1, { minWidth: 0 }]}>
        <Avatar
          {...(avatarSize && { size: avatarSize })}
          pfp={address}
          address={address}
          smartAccountType={smartAccountType}
          displayTypeBadge={displayTypeBadge}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          {/* A name too long for the row is cut short, so the badge after it stays in the row */}
          <View style={[flexbox.directionRow, flexbox.alignCenter, { minWidth: 0 }]}>
            <Text
              fontSize={fontSize}
              weight="medium"
              numberOfLines={1}
              style={[!name && spacings.mrTy, { flexShrink: 1 }]}
            >
              {name ||
                (account?.addr === selectedAccount?.addr
                  ? account?.preferences.label
                  : 'New address')}
            </Text>
            {isViewOnly && <ViewOnlyBadge style={{ ...spacings.mlTy, flexShrink: 0 }} />}
          </View>
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              isNarrowWebLayout && { flex: 1, minWidth: 0 }
            ]}
          >
            <AccountAddress
              {...reverseLookup}
              address={address}
              addressHighlight={addressHighlight}
              containerStyle={{ paddingVertical: 0 }}
              withCopy={withCopy}
              plainAddressMaxLength={plainAddressMaxLength}
              withUpdateEnsInTooltip={!isEditable}
              searchToHighlight={searchToHighlight}
            />
          </View>
        </View>
      </View>
      {/* Renamed and deleted from the menu, so the name shows no pencil of its own */}
      {!!name && (isEditable || isManageable) && (
        <ManageContact
          address={address}
          name={name}
          canRename={isEditable}
          canDelete={isManageable}
        />
      )}
    </ContainerElement>
  )
}

export default React.memo(AddressBookContact)
