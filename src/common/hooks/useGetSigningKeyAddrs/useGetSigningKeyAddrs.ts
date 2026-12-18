import { useCallback, useMemo } from 'react'

import { Account } from '@ambire-common/interfaces/account'
import { getSigningKeyAddrs } from '@ambire-common/utils/accounts'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

type SigningKeyAddrsByAccount = Record<Account['addr'], string[]>

const NO_ACCOUNTS: SigningKeyAddrsByAccount = {}

// As JSON, so the components re-render only when the keys change, not on every state update
const selectSigningKeyAddrsKey = (state: AllControllersMappingType['AccountsController']) =>
  JSON.stringify(
    Object.fromEntries(
      (state.accounts || []).map((account) => [
        account.addr,
        getSigningKeyAddrs(account, state.accountStates?.[account.addr])
      ])
    )
  )

/**
 * Returns a function that gives the addresses of the keys that sign for an account, as read
 * from each network, as they can change there, see `getSigningKeyAddrs`.
 * Use it instead of `account.associatedKeys` to tell which keys sign for an account.
 * It reads every account, so for one account, e.g. in a row of a list, use `useSigningKeyAddrs`.
 */
const useGetSigningKeyAddrs = () => {
  const { state: signingKeyAddrsKey } = useController(
    'AccountsController',
    selectSigningKeyAddrsKey
  )
  const signingKeyAddrsByAccount = useMemo<SigningKeyAddrsByAccount>(
    () => (signingKeyAddrsKey ? JSON.parse(signingKeyAddrsKey) : NO_ACCOUNTS),
    [signingKeyAddrsKey]
  )

  // An account not in the wallet yet, e.g. one being imported, has no states to read them from
  return useCallback(
    (account: Pick<Account, 'addr' | 'associatedKeys'>): string[] =>
      signingKeyAddrsByAccount[account.addr] ?? account.associatedKeys,
    [signingKeyAddrsByAccount]
  )
}

export default useGetSigningKeyAddrs
