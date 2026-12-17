import { useCallback, useMemo } from 'react'

import { Account } from '@ambire-common/interfaces/account'
import { getSigningKeyAddrs } from '@ambire-common/utils/accounts'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts

/** The user's Safe accounts that the given account is a signer of, on any of their networks */
const useSafesSignedFor = (account: Account): Account[] => {
  const { state: accounts } = useController('AccountsController', selectAccounts)
  // Only the Safes are read, and as JSON, so a row of a list re-renders only when they change
  const selectSignedSafeAddrsKey = useCallback(
    (state: AllControllersMappingType['AccountsController']) =>
      JSON.stringify(
        (state.accounts || [])
          .filter(
            (safe) =>
              !!safe.safeCreation &&
              getSigningKeyAddrs(safe, state.accountStates?.[safe.addr]).includes(account.addr)
          )
          .map(({ addr }) => addr)
      ),
    [account.addr]
  )
  const { state: signedSafeAddrsKey } = useController(
    'AccountsController',
    selectSignedSafeAddrsKey
  )

  return useMemo(() => {
    const signedSafeAddrs: string[] = signedSafeAddrsKey ? JSON.parse(signedSafeAddrsKey) : []

    return accounts.filter(({ addr }) => signedSafeAddrs.includes(addr))
  }, [accounts, signedSafeAddrsKey])
}

export default useSafesSignedFor
