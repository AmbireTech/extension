import { useCallback, useMemo } from 'react'

import { Account } from '@ambire-common/interfaces/account'
import { getSigningKeyAddrs } from '@ambire-common/utils/accounts'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const NO_KEYS: string[] = []

/**
 * The addresses of the keys that sign for one account, as read from each network, as they can
 * change there, see `getSigningKeyAddrs`. Reads only that account's states, so it suits a row of
 * a list. For several accounts, use `useGetSigningKeyAddrs`.
 */
const useSigningKeyAddrs = (
  account: Pick<Account, 'addr' | 'associatedKeys' | 'safeCreation'> | null | undefined
): string[] => {
  // As JSON, so the component re-renders only when the keys change, not on every state update
  const selectSigningKeyAddrsKey = useCallback(
    (state: AllControllersMappingType['AccountsController']) =>
      account
        ? JSON.stringify(getSigningKeyAddrs(account, state.accountStates?.[account.addr]))
        : '',
    [account]
  )
  const { state: signingKeyAddrsKey } = useController(
    'AccountsController',
    selectSigningKeyAddrsKey
  )

  return useMemo<string[]>(
    () => (signingKeyAddrsKey ? JSON.parse(signingKeyAddrsKey) : NO_KEYS),
    [signingKeyAddrsKey]
  )
}

export default useSigningKeyAddrs
