import { View } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import AccountAddress from '@common/components/AccountAddress'
import Avatar from '@common/components/Avatar'
import Text from '@common/components/Text'
import useReverseLookup from '@common/hooks/useReverseLookup'
import flexbox from '@common/styles/utils/flexbox'

/**
 * An account's name and address. Pass `withAvatar={false}` when the avatar is drawn elsewhere,
 * like a select option's `icon`
 */
const AccountOption = ({ acc, withAvatar = true }: { acc: Account; withAvatar?: boolean }) => {
  const reverseLookup = useReverseLookup({
    address: acc.addr,
    privacyUpdateMode: 'never'
  })

  return (
    <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter]}>
      {withAvatar && (
        <Avatar
          pfp={acc.preferences.pfp}
          address={acc.addr}
          size={32}
          smartAccountType={(acc.creation && 'Ambire') || (acc.safeCreation && 'Safe')}
        />
      )}
      <View style={flexbox.flex1}>
        <Text fontSize={14} weight="medium" style={{ lineHeight: 20 }} numberOfLines={1}>
          {acc.preferences.label}
        </Text>
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          <AccountAddress
            {...reverseLookup}
            address={acc.addr}
            plainAddressMaxLength={32}
            withCopy={false}
          />
        </View>
      </View>
    </View>
  )
}

export default AccountOption
