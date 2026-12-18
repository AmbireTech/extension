import { useMemo } from 'react'
import { View } from 'react-native'

import { isSmartAccount as getIsSmartAccount } from '@ambire-common/libs/account/account'
import { getIsViewOnly } from '@ambire-common/utils/accounts'
import Alert from '@common/components/Alert'
import NoKeysToSignAlert from '@common/components/NoKeysToSignAlert'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useSigningKeyAddrs from '@common/hooks/useSigningKeyAddrs'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  requestType?: 'encrypt' | 'decrypt'
}

/**
 * Hook that provides encryption capability validation logic.
 * Used for screens that require internal keys for encryption/decryption operations.
 */
const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

export const useEncryptionCapability = ({ requestType }: Props = { requestType: 'encrypt' }) => {
  const { t } = useTranslation()
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const keystoreState = useController('KeystoreController').state

  const signingKeyAddrs = useSigningKeyAddrs(account)

  const isViewOnly = getIsViewOnly(keystoreState.keys, signingKeyAddrs)
  const isSmartAccount = getIsSmartAccount(account)

  const selectedAccountKeyStoreKeys = useMemo(
    () => keystoreState.keys.filter((key) => signingKeyAddrs.includes(key.addr)),
    [keystoreState.keys, signingKeyAddrs]
  )

  const internalKey = useMemo(
    () => selectedAccountKeyStoreKeys.find((k) => k.type === 'internal'),
    [selectedAccountKeyStoreKeys]
  )

  const errorNode = useMemo(() => {
    const requestSpecifics =
      requestType === 'encrypt'
        ? t('the capability to encrypt messages')
        : t('to decrypt an encrypted message')

    if (isSmartAccount)
      return (
        <Alert
          title={
            <Text>
              {t(
                'This app is requesting {{requestSpecifics}}, which is not supported by smart contract wallets.',
                { requestSpecifics }
              )}
            </Text>
          }
          type="error"
        />
      )

    const hasKeyButNotAnInternalOne = !isViewOnly && !internalKey
    if (hasKeyButNotAnInternalOne)
      return (
        <Alert
          title={
            <Text>
              {t(
                'This app is requesting {{requestSpecifics}}, which is not supported by hardware wallets.',
                { requestSpecifics }
              )}
            </Text>
          }
          type="error"
        />
      )

    return null
  }, [internalKey, isSmartAccount, isViewOnly, t, requestType])

  const actionFooterResolveNode = useMemo(() => {
    if (isSmartAccount || !isViewOnly) return null

    return (
      <View style={[{ flex: 3 }, flexbox.directionRow, flexbox.justifyEnd]}>
        <NoKeysToSignAlert type="short" isTransaction={false} />
      </View>
    )
  }, [isSmartAccount, isViewOnly])

  const isDisabled = isViewOnly || isSmartAccount || !internalKey

  return {
    internalKey,
    selectedAccountKeyStoreKeys,
    errorNode,
    actionFooterResolveNode,
    isDisabled
  }
}
