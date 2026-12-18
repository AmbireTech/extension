import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { AMBIRE_ACCOUNT_FACTORY } from '@ambire-common/consts/deploy'
import { HARDWARE_WALLET_DEVICE_NAMES } from '@ambire-common/consts/hardwareWallets'
import { Account } from '@ambire-common/interfaces/account'
import {
  canBecomeSmarter,
  canOrHasBecomeSmarter,
  isSmartAccount
} from '@ambire-common/libs/account/account'
import { getIsViewOnly, getSigningKeyAddrs } from '@ambire-common/utils/accounts'
import useController from '@common/hooks/useController'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectKeys = (state: AllControllersMappingType['KeystoreController']) => state.keys
const selectAccountStates = (state: AllControllersMappingType['AccountsController']) =>
  state.accountStates

const useHasGasTank = ({ account }: { account: Account | null }) => {
  const { t } = useTranslation()
  const { state: keys } = useController('KeystoreController', selectKeys)
  const { state: accountStates } = useController('AccountsController', selectAccountStates)

  const isViewOnly = useMemo(
    () =>
      account && getIsViewOnly(keys, getSigningKeyAddrs(account, accountStates?.[account.addr])),
    [account, keys, accountStates]
  )

  const getAccKeys = useCallback(
    (acc: Account | null) => {
      if (!acc) return []
      const signingKeyAddrs = getSigningKeyAddrs(acc, accountStates?.[acc.addr])

      return keys.filter((key) => signingKeyAddrs.includes(key.addr))
    },
    [keys, accountStates]
  )

  const canUseGasTank = useMemo(() => {
    if (!account) return false

    // not available for v1 accounts
    // The factory address remains the source for identifying legacy accounts.
    // Account state is used separately below only to detect upgraded EOAs.
    // Collateral damage might become old v2 SAs we used for testing that
    // are already deprecated and chances are the gas tank doesn't work there
    // so it's better to disable it for them as well
    if (account.creation && account.creation.factoryAddr !== AMBIRE_ACCOUNT_FACTORY) return false

    if (isViewOnly) return true // assume view only accounts CAN use Gas Tank, not knowing their key types yet

    return isSmartAccount(account) || canBecomeSmarter(account, getAccKeys(account))
  }, [account, getAccKeys, isViewOnly])

  const requiresEip7702 = useMemo(
    () => !!account && canOrHasBecomeSmarter(account, accountStates, getAccKeys(account)),
    [account, accountStates, getAccKeys]
  )

  const disabledReason = useMemo(() => {
    if (canUseGasTank) return ''

    if (account?.safeCreation) return t('Not available for Safe wallets, yet.')

    if (account?.creation)
      return t(
        'This feature is no longer available for Ambire v1 accounts and other legacy Ambire smart accounts.'
      )

    const accountKeys = getAccKeys(account)
    const unsupportedKeyTypes = Array.from(accountKeys.map((key) => key.type)).filter(
      (type): type is keyof typeof HARDWARE_WALLET_DEVICE_NAMES =>
        type in HARDWARE_WALLET_DEVICE_NAMES
    )
    const unsupportedKeyTypeNames = unsupportedKeyTypes.map(
      (type) => HARDWARE_WALLET_DEVICE_NAMES[type]
    )

    return t(
      "Not available for {{typesOfKey}} wallets yet. Requires EIP-7702 (that enables EOAs to gain smart account capabilities) which these devices don't support yet.",
      {
        typesOfKey: unsupportedKeyTypeNames.join(` ${t('and')} `)
      }
    )
  }, [account, canUseGasTank, getAccKeys, t])

  return { canUseGasTank, isViewOnly, disabledReason, requiresEip7702 }
}

export default useHasGasTank
