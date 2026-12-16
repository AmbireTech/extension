import React, { FC, useMemo } from 'react'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import {
  isAmbireV1LinkedAccount as getIsAmbireV1LinkedAccount,
  isSmartAccount as getIsSmartAccount
} from '@ambire-common/libs/account/account'
import ViewOnlyIcon from '@common/assets/svg/ViewOnlyIcon'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

import BadgeWithPreset from '../BadgeWithPreset'

interface Props {
  accountData: Account
  /** The account's own keystore keys, so a list of rows subscribes to them only once */
  accountKeys: Key[]
  // When false, badges drop their fixed left margin so a parent columnGap can space them
  withSpacing?: boolean
  /** When false, the view-only badge is left out, for rows that show it in `AccountKeysBadge` */
  withViewOnly?: boolean
}

const AccountBadges: FC<Props> = ({
  accountData,
  accountKeys,
  withSpacing = true,
  withViewOnly = true
}) => {
  const { theme } = useTheme()

  const isSmartAccount = useMemo(
    () => getIsSmartAccount(accountData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [accountData?.addr]
  )

  const isAmbireV1LinkedAccount = useMemo(() => {
    return getIsAmbireV1LinkedAccount(accountData?.creation?.factoryAddr)
  }, [accountData?.creation?.factoryAddr])

  const isSafeAccount = !!accountData.safeCreation

  return (
    <>
      {withViewOnly && !accountKeys.length && !isSafeAccount && (
        <BadgeWithPreset
          preset="view-only"
          isIconLeading
          isTooltipOnBadge
          style={{
            ...(withSpacing ? spacings.mlTy : {}),
            borderWidth: 1,
            borderColor: theme.tertiaryBorder
          }}
        >
          <ViewOnlyIcon width={14} height={14} color={theme.iconTertiary} />
        </BadgeWithPreset>
      )}

      {isSmartAccount && isAmbireV1LinkedAccount && (
        <BadgeWithPreset
          preset="ambire-v1"
          isIconLeading
          style={withSpacing ? spacings.mlTy : undefined}
        />
      )}
    </>
  )
}

export default React.memo(AccountBadges)
