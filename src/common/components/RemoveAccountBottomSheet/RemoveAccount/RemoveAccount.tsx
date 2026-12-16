import React, { FC, useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import { getAccountRemovalKeys, getKeySeedId } from '@ambire-common/libs/keys/keys'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import ExportIcon from '@common/assets/svg/ExportIcon'
import Alert from '@common/components/Alert'
import Avatar from '@common/components/Avatar'
import Button from '@common/components/Button'
import Checkbox from '@common/components/Checkbox'
import { PanelTitle } from '@common/components/Panel/Panel'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import { ACCOUNT_AVATAR_SIZE } from '@common/modules/account-select/components/Account/styles'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import joinNames from '@common/utils/joinNames'
import {
  getKeyDeviceName,
  isKeyFromSavedSeed,
  selectKeys,
  selectUnsupportedKeys
} from '@common/utils/keys'

import type { TFunction } from 'i18next'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  account: Account
  onCancel: () => void
  onRemoved: () => void
  onExportPress: (key: Key) => void
}

type Seeds = AllControllersMappingType['KeystoreController']['seeds']

// Stable, so the selectors don't return a new array (and re-render) on every update
const NO_ACCOUNTS: Account[] = []
const NO_SEEDS: Seeds = []

const selectAccounts = (state: AllControllersMappingType['AccountsController']) =>
  state.accounts || NO_ACCOUNTS
const selectAccountStates = (state: AllControllersMappingType['AccountsController']) =>
  state.accountStates
const selectSeeds = (state: AllControllersMappingType['KeystoreController']) =>
  state.seeds || NO_SEEDS

/** What the sheet shows, kept as it was before the removal while the sheet closes */
type RemovalPreview = {
  /** Private keys that only the user's own backup can bring back */
  keysLostWithoutBackup: Key[]
  /** Keys from a recovery phrase saved in the app */
  keysFromSavedSeed: Key[]
  hardwareDeviceNames: string[]
  accountsSharingKeys: Account[]
  /** No other key from the recovery phrase of the removed keys stays */
  isLastKeyOfSeed: boolean
}

type Note = { id: string; title: string; text?: string }

/** The info notes that tell the user what stays after the removal and how to add the account again */
const getNotes = (account: Account, preview: RemovalPreview, t: TFunction): Note[] => {
  const notes: Note[] = []

  if (preview.keysFromSavedSeed.length) {
    notes.push({
      id: 'saved-seed',
      title: t('You can add this account again from your saved recovery phrase.'),
      text: preview.isLastKeyOfSeed
        ? t('The recovery phrase stays saved. You can delete it in Settings → Recovery phrases.')
        : undefined
    })
  }
  if (preview.hardwareDeviceNames.length) {
    notes.push({
      id: 'hardware',
      title: t(
        'The key stays on your {{device}} device. You can add this account again at any time.',
        { device: joinNames(preview.hardwareDeviceNames, t) }
      )
    })
  }
  if (preview.accountsSharingKeys.length) {
    notes.push({
      id: 'shared-keys',
      title: t('Keys shared with {{names}} stay in Ambire.', {
        names: joinNames(
          preview.accountsSharingKeys.map(({ preferences }) => preferences.label),
          t
        )
      })
    })
  }

  const hasRemovedKeys =
    !!preview.keysLostWithoutBackup.length ||
    !!preview.keysFromSavedSeed.length ||
    !!preview.hardwareDeviceNames.length
  if (hasRemovedKeys) return notes

  if (account.safeCreation) {
    notes.push({ id: 'safe', title: t('You can add this Safe again with its address.') })
    return notes
  }
  if (!preview.accountsSharingKeys.length) {
    notes.push({
      id: 'view-only',
      title: t('No keys are deleted. You can add it again at any time with its address.')
    })
  }

  return notes
}

/**
 * Asks the user to confirm removing an account. Tells which of its keys are deleted with it and
 * how to add it again, and asks for a backup before deleting a private key the app can't restore.
 */
const RemoveAccount: FC<Props> = ({ account, onCancel, onRemoved, onExportPress }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const { state: accountStates } = useController('AccountsController', selectAccountStates)
  const { state: keys } = useController('KeystoreController', selectKeys)
  const { state: unsupportedKeys } = useController('KeystoreController', selectUnsupportedKeys)
  const { state: seeds } = useController('KeystoreController', selectSeeds)
  const { dispatch: mainDispatch } = useController('MainController')
  const [hasBackup, setHasBackup] = useState(false)
  const [previewBeforeRemoval, setPreviewBeforeRemoval] = useState<RemovalPreview | null>(null)

  const livePreview: RemovalPreview = useMemo(() => {
    const allKeys = [...keys, ...unsupportedKeys]
    const { keysToRemove, accountsSharingKeys } = getAccountRemovalKeys({
      account,
      accounts,
      accountStates: accountStates || {},
      keys: allKeys
    })
    const keysFromSavedSeed = keysToRemove.filter((key) => isKeyFromSavedSeed(key, seeds))
    const removedSeedIds = new Set(keysFromSavedSeed.map(getKeySeedId))

    return {
      keysLostWithoutBackup: keysToRemove.filter(
        (key) => key.type === 'internal' && !isKeyFromSavedSeed(key, seeds)
      ),
      keysFromSavedSeed,
      hardwareDeviceNames: Array.from(
        new Set(
          keysToRemove
            .filter((key) => key.type !== 'internal')
            .map((key) => getKeyDeviceName(key.type))
        )
      ),
      accountsSharingKeys,
      isLastKeyOfSeed: !allKeys.some(
        (key) => !keysToRemove.includes(key) && removedSeedIds.has(getKeySeedId(key))
      )
    }
  }, [account, accounts, accountStates, keys, unsupportedKeys, seeds])

  // Once removed, the account and its keys are gone from the state while the sheet is still closing
  const preview = previewBeforeRemoval || livePreview
  const { keysLostWithoutBackup } = preview
  const isLostWithoutBackup = !!keysLostWithoutBackup.length
  const notes = useMemo(() => getNotes(account, preview, t), [account, preview, t])

  const handleRemove = useCallback(() => {
    playHaptic('commit')
    setPreviewBeforeRemoval(livePreview)
    mainDispatch({ type: 'method', params: { method: 'removeAccount', args: [account.addr] } })
    onRemoved()
  }, [account.addr, livePreview, mainDispatch, onRemoved])

  return (
    <View>
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbLg]}>
        <PanelTitle
          title={t('Remove {{label}}?', { label: account.preferences.label })}
          style={isWeb ? text.left : text.center}
        />
      </View>

      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          spacings.phSm,
          spacings.pvSm,
          spacings.mbLg,
          common.borderRadiusPrimary,
          { backgroundColor: theme.secondaryBackground }
        ]}
      >
        <Avatar
          pfp={account.preferences.pfp}
          address={account.addr}
          size={ACCOUNT_AVATAR_SIZE}
          smartAccountType={
            (account.creation && 'Ambire') || (account.safeCreation && 'Safe') || undefined
          }
          typeBadgeRingColor={theme.secondaryBackground}
        />
        <View style={flexbox.flex1}>
          <Text fontSize={14} weight="medium" numberOfLines={1}>
            {account.preferences.label}
          </Text>
          <Text fontSize={12} appearance="secondaryText">
            {shortenAddress(account.addr, 13)}
          </Text>
        </View>
      </View>

      {isLostWithoutBackup && (
        <Alert
          type="error"
          size="sm"
          style={spacings.mbSm}
          title={
            keysLostWithoutBackup.length === 1
              ? t(
                  "This deletes the account's private key from Ambire. Without a backup, you'll lose access to this account."
                )
              : t(
                  "This deletes {{count}} private keys of this account from Ambire. Without a backup, you'll lose access to this account.",
                  { count: keysLostWithoutBackup.length }
                )
          }
        >
          {keysLostWithoutBackup.map((key) => (
            <Button
              key={`${key.addr}-${key.type}`}
              type="secondary"
              size="small"
              text={
                keysLostWithoutBackup.length === 1
                  ? t('Export key')
                  : t('Export {{label}}', { label: key.label })
              }
              onPress={() => onExportPress(key)}
              hasBottomSpacing={false}
              style={[spacings.mtSm, { alignSelf: 'flex-start', height: 32 }]}
            >
              <ExportIcon
                style={spacings.mlTy}
                color={theme.primaryAccent}
                width={16}
                height={16}
              />
            </Button>
          ))}
        </Alert>
      )}

      {notes.map((note) => (
        <Alert
          key={note.id}
          type="info"
          size="sm"
          style={spacings.mbSm}
          title={note.title}
          text={note.text}
        />
      ))}

      <Text fontSize={13} appearance="secondaryText" style={[spacings.mtTy, spacings.mbLg]}>
        {t(
          "This doesn't affect your funds. It only removes the account from Ambire on this device."
        )}
      </Text>

      {isLostWithoutBackup && (
        <Checkbox
          value={hasBackup}
          onValueChange={setHasBackup}
          label={
            keysLostWithoutBackup.length === 1
              ? t('I have a backup of this private key')
              : t('I have a backup of these private keys')
          }
          style={spacings.mbLg}
          testID="remove-account-backup-checkbox"
        />
      )}

      <View style={[flexbox.directionRow, { columnGap: 12 }]}>
        <Button
          type="secondary"
          text={t('Cancel')}
          onPress={onCancel}
          style={flexbox.flex1}
          hasBottomSpacing={false}
        />
        <Button
          type="dangerFilled"
          text={t('Remove')}
          onPress={handleRemove}
          disabled={!!previewBeforeRemoval || (isLostWithoutBackup && !hasBackup)}
          style={flexbox.flex1}
          hasBottomSpacing={false}
          testID="confirm-remove-account-button"
        />
      </View>
    </View>
  )
}

export default React.memo(RemoveAccount)
