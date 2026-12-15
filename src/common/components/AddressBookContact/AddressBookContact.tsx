import React, { FC, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'

import AccountAddress from '@common/components/AccountAddress'
import { ViewOnlyBadge } from '@common/components/AccountKeysBadge'
import Avatar from '@common/components/Avatar'
import Editable from '@common/components/Editable'
import Text from '@common/components/Text'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useControllersMiddleware from '@common/hooks/useControllersMiddleware'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useReverseLookup from '@common/hooks/useReverseLookup'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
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
  height?: number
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
  height = 20,
  isActive = false,
  isViewOnly = false,
  searchToHighlight
}) => {
  const { isNarrowWebLayout } = useCompactLayout()
  const ContainerElement = onPress ? AnimatedPressable : View

  const { t } = useTranslation()
  const { theme } = useTheme(getStyles)
  const { addToast } = useToast()
  const { dispatch } = useControllersMiddleware()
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

  const onSave = (newName: string) => {
    dispatch({
      type: 'ADDRESS_BOOK_CONTROLLER_RENAME_CONTACT',
      params: { address, newName }
    })
    addToast(t('Successfully renamed contact'))
  }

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
        common.borderRadiusPrimary,
        style,
        onPress && animStyle
      ]}
      onPress={onPress}
      {...(onPress ? bindAnim : {})}
      testID={testID}
    >
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.flex1,
          isNarrowWebLayout && { minWidth: 0 }
        ]}
      >
        <Avatar
          {...(avatarSize && { size: avatarSize })}
          pfp={address}
          address={address}
          smartAccountType={smartAccountType}
          displayTypeBadge={displayTypeBadge}
        />
        <View style={[{ flex: 1 }, isNarrowWebLayout && { minWidth: 0 }]}>
          {isEditable ? (
            <Editable
              fontSize={fontSize}
              textProps={{
                weight: 'medium'
              }}
              height={height}
              minWidth={80}
              maxLength={32}
              initialValue={name}
              onSave={onSave}
              testID="contact-name"
            />
          ) : (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                isNarrowWebLayout && { minWidth: 0 }
              ]}
            >
              <Text
                fontSize={fontSize}
                weight="medium"
                numberOfLines={isNarrowWebLayout ? 1 : undefined}
                style={[!name && spacings.mrTy, isViewOnly && { flexShrink: 1 }]}
              >
                {name ||
                  (account?.addr === selectedAccount?.addr
                    ? account?.preferences.label
                    : 'New address')}
              </Text>
              {isViewOnly && <ViewOnlyBadge style={spacings.mlTy} />}
            </View>
          )}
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
      {isManageable && name ? <ManageContact address={address} name={name} /> : null}
    </ContainerElement>
  )
}

export default React.memo(AddressBookContact)
