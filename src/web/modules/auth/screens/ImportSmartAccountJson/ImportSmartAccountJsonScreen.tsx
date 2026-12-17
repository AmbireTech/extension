import { computeAddress, getAddress, isAddress, isHexString } from 'ethers'
import React, { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Linking, TouchableOpacity, View } from 'react-native'

import { AMBIRE_ACCOUNT_FACTORY } from '@ambire-common/consts/deploy'
import { Account, AccountCreation } from '@ambire-common/interfaces/account'
import { ReadyToAddKeys } from '@ambire-common/interfaces/keystore'
import { getDefaultAccountPreferences } from '@ambire-common/libs/account/account'
import { isValidPrivateKey } from '@ambire-common/libs/keyIterator/keyIterator'
import UploadIcon from '@common/assets/svg/UploadIcon'
import Alert from '@common/components/Alert'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Panel from '@common/components/Panel'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { Trans, useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import eventBus from '@common/services/event/eventBus'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import PasswordConfirmation from '@common/modules/settings/components/PasswordConfirmation'

import getStyles from './styles'
import useToast from '@common/hooks/useToast'

type ImportedJson = Account & {
  privateKey?: string
  creation: AccountCreation
  id?: string
  encryptedKey?: string
  salt?: string
  iv?: string
}

const validateJson = (json: ImportedJson): { error?: string; success: boolean } => {
  if ('id' in json && isAddress(json.id)) {
    return {
      error: 'Invalid json or you are trying to add Ambire v1 account which is not allowed.',
      success: false
    }
  }

  if (!('addr' in json) || !isAddress(json.addr)) {
    return {
      error:
        'Invalid address in json. Please check if it is present. If it is, make sure it is checksummed.',
      success: false
    }
  }

  if (
    !('associatedKeys' in json) ||
    !Array.isArray(json.associatedKeys) ||
    json.associatedKeys.length !== 1
  ) {
    return {
      error: 'Invalid associatedKeys in json. Please contact support.',
      success: false
    }
  }

  if (!('creation' in json)) {
    return {
      error: 'Creation data missing in provided json.',
      success: false
    }
  }

  const creation = json.creation
  if (!('bytecode' in creation) || !isHexString(creation.bytecode)) {
    return {
      error: 'Invalid bytecode in provided json.',
      success: false
    }
  }

  if (
    !('factoryAddr' in creation) ||
    !isHexString(creation.factoryAddr) ||
    !isAddress(creation.factoryAddr)
  ) {
    return {
      error: 'Invalid factoryAddr in provided json.',
      success: false
    }
  }

  if (creation.factoryAddr !== AMBIRE_ACCOUNT_FACTORY) {
    return {
      error:
        'factoryAddr in json is different than the factory for Ambire accounts. Are you importing an Ambire v1 account? Importing V1 accounts is not supported.',
      success: false
    }
  }

  if (!('salt' in creation) || !isHexString(creation.salt)) {
    return {
      error: 'Invalid salt in provided json.',
      success: false
    }
  }

  if (
    !('initialPrivileges' in json) ||
    !Array.isArray(json.initialPrivileges) ||
    json.initialPrivileges.length !== 1 ||
    !Array.isArray(json.initialPrivileges[0]) ||
    json.initialPrivileges[0].length !== 2
  ) {
    return {
      error: 'Invalid initialPrivileges in provided json.',
      success: false
    }
  }

  // @backwards-compatibility
  // for old jsons that have an unencrypted private key in them
  if (json.privateKey) {
    if (!isValidPrivateKey(json.privateKey)) {
      return {
        error: 'Invalid privateKey in provided json.',
        success: false
      }
    }

    if (computeAddress(json.privateKey) !== getAddress(json.associatedKeys[0]!)) {
      return {
        error:
          'PrivateKey and associatedKey address mismatch. Are you providing the correct private key?',
        success: false
      }
    }

    return {
      success: true
    }
  }

  if (!json.encryptedKey || !isHexString(json.encryptedKey)) {
    return {
      error: 'Invalid key in provided json.',
      success: false
    }
  }

  if (!json.salt || !json.iv || !isHexString(json.salt) || !isHexString(json.encryptedKey)) {
    return {
      error: 'Invalid encryption information in provided json.',
      success: false
    }
  }

  return {
    success: true
  }
}

const SmartAccountImportScreen = () => {
  const { addToast } = useToast()
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getStyles)
  const [error, setError] = useState('')
  const [accountToImport, setAccountToImport] = useState<Account | null>(null)
  const [encryptedKey, setEncryptedKey] = useState<{
    key: string
    salt: string
    iv: string
  } | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { dispatchAndWait: accountPickerDispatchAndWait } = useController('AccountPickerController')

  const {
    state: { accounts }
  } = useController('AccountsController')
  const { dispatch: keystoreDispatch } = useController('KeystoreController')
  const { goToNextRoute, goToPrevRoute } = useOnboardingNavigation()

  const {
    ref: sheetRefConfirmKeyPassword,
    open: openConfirmKeyPassword,
    close: closeConfirmKeyPassword
  } = useSheetRef()

  const importSmartAccountJson = useCallback(
    async (readyToAddAccount: Account, privateKey: string) => {
      const keys: ReadyToAddKeys['internal'] = [
        {
          addr: computeAddress(privateKey),
          label: '',
          type: 'internal',
          privateKey,
          dedicatedToOneSA: true,
          meta: { createdAt: Date.now() }
        }
      ]

      try {
        // Prepared for the personalize step, which adds the account and its key once the
        // user proceeds
        await accountPickerDispatchAndWait({
          type: 'method',
          params: {
            method: 'prepareAccounts',
            args: [{ accounts: [readyToAddAccount], keys: { internal: keys, external: [] } }]
          }
        })
        setAccountToImport(null)
        goToNextRoute(WEB_ROUTES.accountPersonalize)
      } catch (e) {
        // The controller reports its own failures, here the screen only becomes usable again
        console.error('Failed to prepare the account from the JSON file', e)
      } finally {
        setIsLoading(false)
      }
    },
    [accountPickerDispatchAndWait, goToNextRoute]
  )

  useEffect(() => {
    const onReceiveOneTimeData = (data: any) => {
      if (!data.privateKey || !accountToImport) return
      void importSmartAccountJson(accountToImport, data.privateKey)
    }

    eventBus.addEventListener('receiveOneTimeData', onReceiveOneTimeData)

    return () => eventBus.removeEventListener('receiveOneTimeData', onReceiveOneTimeData)
  }, [accountToImport, importSmartAccountJson])

  const handleFileUpload = (files: any) => {
    setError('')
    setIsLoading(true)
    setEncryptedKey(null)
    setAccountToImport(null)

    const file = files[0]
    if (file.type !== 'application/json') {
      setError('Please upload a valid json file')
      setIsLoading(false)
      return
    }

    file.text().then((contents: string) => {
      try {
        const accountData: ImportedJson = JSON.parse(contents)
        const validation = validateJson(accountData)
        if (!validation.success) {
          setIsLoading(false)
          validation.error && setError(validation.error)
          return
        }

        const accountAddr = getAddress(accountData.addr)
        const isAlreadyAdded = accounts.some((acc) => getAddress(acc.addr) === accountAddr)
        if (isAlreadyAdded) {
          setIsLoading(false)
          setError('This account is already in your wallet.')
          return
        }

        const readyToAddAccount: Account = {
          addr: accountAddr,
          associatedKeys: accountData.associatedKeys,
          initialPrivileges: accountData.initialPrivileges,
          creation: accountData.creation,
          newlyAdded: true,
          preferences:
            accountData.preferences ?? getDefaultAccountPreferences(accountAddr, accounts, 0)
        }
        setAccountToImport(readyToAddAccount)

        if (accountData.privateKey) {
          void importSmartAccountJson(readyToAddAccount, accountData.privateKey)
          return
        }

        // encrypted key handle from now on
        // all the below data has been validated to exist at this point
        setEncryptedKey({
          key: accountData.encryptedKey!,
          salt: accountData.salt!,
          iv: accountData.iv!
        })
        openConfirmKeyPassword()
      } catch (e) {
        console.error(e)
        setError('Could not parse file. Please upload a valid json file')
        setIsLoading(false)
      }
    })
  }

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDrop: handleFileUpload
  })

  const handleGuideLinkPressed = useCallback(
    () =>
      Linking.openURL(
        'https://help.ambire.com/en/articles/13714255-how-to-add-your-v1-ambire-smart-account-legacy-to-the-extension'
      ),
    []
  )

  // Closing the password sheet gives up on the import, so it stops loading
  const handleCloseConfirmKeyPassword = useCallback(() => {
    closeConfirmKeyPassword()
    setIsLoading(false)
  }, [closeConfirmKeyPassword])

  const onPasswordSubmitted = (password: string) => {
    if (!encryptedKey || !accountToImport) {
      addToast(t('Encrypted key or account to import is not set. Should not happen.'), {
        type: 'error'
      })
      return
    }

    keystoreDispatch({
      type: 'method',
      params: {
        method: 'sendPasswordDecryptedPrivateKeyToUi',
        args: [
          password,
          encryptedKey.key,
          encryptedKey.salt,
          encryptedKey.iv,
          accountToImport.associatedKeys
        ]
      }
    })
  }

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground} width="md">
      <TabLayoutWrapperMainContent>
        <Panel
          title={t('Import JSON backup file')}
          type="onboarding"
          spacingsSize="small"
          withBackButton
          onBackButtonPress={goToPrevRoute}
        >
          <div
            {...getRootProps()}
            style={{
              display: 'flex',
              flex: 1,
              flexDirection: 'column'
            }}
          >
            <View style={styles.dropArea}>
              <input {...getInputProps()} />
              {isLoading ? (
                <View style={[flexbox.flex1, flexbox.center]}>
                  <Spinner style={{ width: 16, height: 16 }} />
                </View>
              ) : isDragActive ? (
                <Text appearance="secondaryText" style={text.center}>
                  Drop your file here...
                </Text>
              ) : (
                <View style={[flexbox.flex1, flexbox.center]}>
                  <UploadIcon width={32} height={32} style={spacings.mbSm} />
                  <Text style={spacings.mbTy} appearance="secondaryText" weight="medium">
                    {t('Drag&Drop your file here')}
                  </Text>
                  <Text
                    style={spacings.mbTy}
                    fontSize={12}
                    appearance="secondaryText"
                    weight="medium"
                  >
                    {t('or')}
                  </Text>
                  <Button
                    type="secondary"
                    size="tiny"
                    style={{ height: 40, ...spacings.phSm }}
                    text={t('Browse files')}
                    onPress={open}
                    hasBottomSpacing={false}
                  />
                </View>
              )}
            </View>
            {!!error ? (
              <Alert type="error" text={error} style={{ ...spacings.mtTy, ...spacings.mb }} />
            ) : (
              <Alert
                title="Ambire v2 Smart Accounts only"
                type="warning"
                size="sm"
                text={
                  <Trans>
                    <Text fontSize={14} appearance="secondaryText">
                      You can import backups only for v2 Smart Accounts created in the Ambire
                      Extension. If you are looking to import v1 Smart Accounts from the web or
                      mobile wallet check{' '}
                      <TouchableOpacity onPress={handleGuideLinkPressed}>
                        <Text color={theme.linkText} fontSize={14} weight="medium">
                          this guide
                        </Text>
                      </TouchableOpacity>
                      .
                    </Text>
                  </Trans>
                }
              />
            )}
          </div>
        </Panel>
        <BottomSheet
          sheetRef={sheetRefConfirmKeyPassword}
          id="confirm-password-bottom-sheet"
          type="modal"
          closeBottomSheet={handleCloseConfirmKeyPassword}
          scrollViewProps={{ contentContainerStyle: { flex: 1 } }}
          containerInnerWrapperStyles={{ flex: 1 }}
          style={{ maxWidth: 432, minHeight: 432, ...spacings.pvLg }}
        >
          <PasswordConfirmation
            title="Decrypt backup"
            text={t(
              'Please enter the password that encrypted this file - the extension password at the time of export.'
            )}
            onPasswordConfirmed={() => closeConfirmKeyPassword()}
            onCustomSubmit={onPasswordSubmitted}
          />
        </BottomSheet>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default SmartAccountImportScreen
