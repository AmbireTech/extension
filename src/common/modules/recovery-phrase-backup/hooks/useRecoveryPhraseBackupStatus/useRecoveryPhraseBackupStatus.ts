import { useMemo } from 'react'

import { getKeySeedId } from '@ambire-common/libs/keys/keys'
import useController from '@common/hooks/useController'
import useSigningKeyAddrs from '@common/hooks/useSigningKeyAddrs'

/**
 * Tells which recovery phrases the user still has to write down.
 *
 * The settings screen lists every phrase that was never backed up, so the user always has
 * a way in. The dashboard banner is stricter and only appears once the account holds funds -
 * there is nothing to lose before that, and nagging users with empty accounts defeats the
 * point of the simplified onboarding. A Privacy Pools account is asked from the start, as the
 * phrase is all there is to it.
 */
export default function useRecoveryPhraseBackupStatus() {
  const { seeds, keys } = useController('KeystoreController').state
  const {
    state: { account: selectedAccount, portfolio, privacyPoolsAccountId }
  } = useController('SelectedAccountController')
  const selectedAccountKeyAddrs = useSigningKeyAddrs(selectedAccount)

  const notBackedUpSeedIds = useMemo(
    () => seeds.filter(({ notBackedUp }) => notBackedUp).map(({ id }) => id),
    [seeds]
  )

  // Phrases awaiting a backup come first, so the user doesn't have to scroll past
  // long lists of accounts to find out that one of their phrases is at risk.
  const seedsSortedByBackupStatus = useMemo(
    () => [...seeds].sort((a, b) => Number(!!b.notBackedUp) - Number(!!a.notBackedUp)),
    [seeds]
  )

  const seedIdOfSelectedAccountNeedingBackup = useMemo(() => {
    // A Privacy Pools account's id is its recovery phrase id
    if (privacyPoolsAccountId)
      return notBackedUpSeedIds.includes(privacyPoolsAccountId) ? privacyPoolsAccountId : null

    if (!selectedAccount || portfolio.totalBalance <= 0) return null

    const seedIdOfSelectedAccount = keys
      .filter(({ addr }) => selectedAccountKeyAddrs.includes(addr))
      .map(getKeySeedId)
      .find(Boolean)

    if (!seedIdOfSelectedAccount) return null

    return notBackedUpSeedIds.includes(seedIdOfSelectedAccount) ? seedIdOfSelectedAccount : null
  }, [
    keys,
    notBackedUpSeedIds,
    portfolio.totalBalance,
    privacyPoolsAccountId,
    selectedAccount,
    selectedAccountKeyAddrs
  ])

  return { notBackedUpSeedIds, seedsSortedByBackupStatus, seedIdOfSelectedAccountNeedingBackup }
}
