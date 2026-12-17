import React, { useCallback, useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FlatList, ListRenderItemInfo, StyleSheet, View } from 'react-native'

import { HD_PATH_TEMPLATE_TYPE } from '@ambire-common/consts/derivation'
import { getKeySeedId } from '@ambire-common/libs/keys/keys'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Panel from '@common/components/Panel/Panel'
import PassphraseBadge from '@common/components/PassphraseBadge'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import useGetSigningKeyAddrs from '@common/hooks/useGetSigningKeyAddrs'
import useTheme from '@common/hooks/useTheme'
import Account from '@common/modules/account-select/components/Account'
import RecoveryPhraseNotBackedUpAlert from '@common/modules/recovery-phrase-backup/components/RecoveryPhraseNotBackedUpAlert'
import useRecoveryPhraseBackupStatus from '@common/modules/recovery-phrase-backup/hooks/useRecoveryPhraseBackupStatus'
import ManageRecoveryPhrase from '@common/modules/settings/ManageRecoveryPhrase'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import SettingsPageHeader from '@web/modules/settings/components/SettingsPageHeader'
import { SettingsRoutesContext } from '@web/modules/settings/contexts/SettingsRoutesContext'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectStatuses = (state: AllControllersMappingType['StorageController']) => state.statuses
const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts

const RecoveryPhraseSettingsScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: statuses } = useController('StorageController', selectStatuses)
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const { seeds, keys } = useController('KeystoreController').state
  const getSigningKeyAddrs = useGetSigningKeyAddrs()
  const { notBackedUpSeedIds, seedsSortedByBackupStatus } = useRecoveryPhraseBackupStatus()
  const { ref: sheetRef, open: openBottomSheet, close: closeBottomSheet } = useSheetRef()
  const [recoveryPhraseToManage, setRecoveryPhraseToManage] = useState<{
    id: string
    label: string
    hdPathTemplate: HD_PATH_TEMPLATE_TYPE
  } | null>(null)
  const { setCurrentSettingsPage } = useContext(SettingsRoutesContext)

  useEffect(() => {
    setCurrentSettingsPage('recovery-phrases')
  }, [setCurrentSettingsPage])

  const getAccountsForSeed = useCallback(
    (seedId: string) => {
      const keysFromSeed = keys.filter((k) => getKeySeedId(k) === seedId)
      const keysFromSeedAddr = keysFromSeed.map(({ addr }) => addr)
      return accounts.filter((a) => getSigningKeyAddrs(a).some((k) => keysFromSeedAddr.includes(k)))
    },
    [keys, accounts, getSigningKeyAddrs]
  )

  useEffect(() => {
    if (recoveryPhraseToManage) openBottomSheet()
  }, [openBottomSheet, recoveryPhraseToManage])

  const renderItem = ({
    item,
    index
  }: ListRenderItemInfo<
    NonNullable<ReturnType<typeof useController<'KeystoreController'>>['state']['seeds']>[number]
  >) => {
    const associatedAccounts = getAccountsForSeed(item.id)
    return (
      <Panel
        testID={`recovery-phrase-row-${item.id}`}
        spacingsSize="small"
        style={{
          marginBottom: index < seedsSortedByBackupStatus.length - 1 ? SPACING_TY : 0,
          backgroundColor: theme.secondaryBackground
        }}
      >
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            !!associatedAccounts.length && spacings.mbMd
          ]}
        >
          <View style={[flexbox.flex1, flexbox.alignStart, spacings.mrSm]}>
            <Text weight="medium" numberOfLines={1}>
              {item.label}
            </Text>
            {item.withPassphrase && (
              <PassphraseBadge passphraseLabel={item.passphraseLabel} style={spacings.mtMi} />
            )}
          </View>
          <Button
            testID={`manage-recovery-phrase-${item.id}`}
            size="small"
            type="secondary"
            childrenPosition="left"
            text={t('Manage')}
            hasBottomSpacing={false}
            onPress={() => setRecoveryPhraseToManage(item)}
          >
            <SettingsIcon width={20} height={20} style={spacings.mrMi} color={theme.primaryText} />
          </Button>
        </View>
        {associatedAccounts.map((a, accIdx) => {
          return (
            <Account
              key={a.addr}
              account={a}
              withSettings={false}
              isSelectable={false}
              isOnSecondaryBackground
              withBadges={false}
              containerStyle={{
                marginBottom: accIdx < associatedAccounts.length - 1 ? SPACING_TY : 0
              }}
              withKeyType={false}
              withCopy={false}
            />
          )
        })}
        {!associatedAccounts.length && (
          <Text
            fontSize={14}
            weight="medium"
            appearance="secondaryText"
            style={[spacings.mvMd, text.center]}
          >
            {item.id === 'legacy-saved-seed' &&
            statuses.associateAccountKeysWithLegacySavedSeedMigration !== 'INITIAL'
              ? t('Linking accounts to this recovery phrase. This may take a moment...')
              : t('No accounts added from this seed.')}
          </Text>
        )}
        {notBackedUpSeedIds.includes(item.id) && (
          <RecoveryPhraseNotBackedUpAlert seedId={item.id} style={spacings.mtSm} />
        )}
      </Panel>
    )
  }

  return (
    <View style={flexbox.flex1}>
      <SettingsPageHeader title={t('Recovery phrases')} />
      {seeds.length ? (
        <FlatList
          data={seedsSortedByBackupStatus}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
        />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFill,
            flexbox.flex1,
            flexbox.alignCenter,
            flexbox.justifyCenter,
            spacings.phLg
          ]}
        >
          <Text style={text.center}>
            {t("You don't have any recovery phrases added to the extension.")}
          </Text>
        </View>
      )}

      <BottomSheet
        sheetRef={sheetRef}
        id="manage-recovery-phrase-bottom-sheet"
        onBackdropPress={() => {
          setRecoveryPhraseToManage(null)
          closeBottomSheet()
        }}
        closeBottomSheet={() => {
          setRecoveryPhraseToManage(null)
          closeBottomSheet()
        }}
        scrollViewProps={{ contentContainerStyle: { flex: 1 } }}
        containerInnerWrapperStyles={{ flex: 1 }}
        style={{ maxWidth: 432, minHeight: 432, ...spacings.pvLg }}
      >
        {!!recoveryPhraseToManage && (
          <ManageRecoveryPhrase
            recoveryPhrase={recoveryPhraseToManage}
            onBackButtonPress={() => {
              setRecoveryPhraseToManage(null)
              closeBottomSheet()
            }}
          />
        )}
      </BottomSheet>
    </View>
  )
}

export default React.memo(RecoveryPhraseSettingsScreen)
