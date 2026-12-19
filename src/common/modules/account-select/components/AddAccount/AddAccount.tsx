import React, { useCallback, useMemo } from 'react'
import { View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import PlusCircleIcon from '@common/assets/svg/PlusCircleIcon'
import AddFromCurrentRecoveryPhraseIcon from '@common/assets/svg/AddFromCurrentRecoveryPhraseIcon'
import AmbireIceBadgeIcon from '@common/assets/svg/AmbireIceBadgeIcon'
import GridPlusBadgeIcon from '@common/assets/svg/GridPlusBadgeIcon'
import ImportJsonIcon from '@common/assets/svg/ImportJsonIcon'
import LedgerBadgeIcon from '@common/assets/svg/LedgerBadgeIcon'
import OneKeyBadgeIcon from '@common/assets/svg/OneKeyBadgeIcon'
import PQ1BadgeIcon from '@common/assets/svg/PQ1BadgeIcon'
import PrivacyPoolsIcon from '@common/assets/svg/PrivacyPoolsIcon'
import PrivateKeyIcon from '@common/assets/svg/PrivateKeyIcon'
import QrBadgeIcon from '@common/assets/svg/QrBadgeIcon'
import SafeBadgeIcon from '@common/assets/svg/SafeBadgeIcon'
import SeedPhraseIcon from '@common/assets/svg/SeedPhraseIcon'
import TrezorBadgeIcon from '@common/assets/svg/TrezorBadgeIcon'
import EyeIcon from '@common/assets/svg/EyeIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import ListRow from '@common/components/ListRow'
import ListSection from '@common/components/ListSection'
import { isAmbireIceEnabled, isMobile, isPrivacyPoolsSupported, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import AddPrivacyPoolsAccountBottomSheet from '@common/modules/account-select/components/AddPrivacyPoolsAccountBottomSheet'
import SavedSeedPhrasesBottomSheet from '@common/modules/account-select/components/SavedSeedPhrasesBottomSheet'
import useCreateNewSeedAccount from '@common/modules/auth/hooks/useCreateNewSeedAccount'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import useAccountPickerHardwareInit from '@common/modules/hardware-wallets/hooks/useAccountPickerHardwareInit'
import useNfcAccountImport from '@common/modules/hardware-wallets/nfc/hooks/useNfcAccountImport'
import { NfcWalletConfigs } from '@common/modules/hardware-wallets/nfc/wallets'
import { NfcWalletIcons } from '@common/modules/hardware-wallets/nfc/wallets/icons'
import { ROUTES, WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings, { GROUP_GAP } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

/** The size of the 36 tile, and of a badge icon whose disc fills 20 of its 24 */
const OPTION_ICON_TILE_SIZE = 36
const OPTION_BADGE_ICON_SIZE = (OPTION_ICON_TILE_SIZE * 24) / 20
const OPTION_ICON_SIZE = 20

type AddAccountOption = {
  key: string
  title: string
  subtitle: string
  icon: React.FC<SvgProps>
  /** A brand mark drawn on its own disc, so it fills the tile instead of sitting on one */
  isBadge?: boolean
  onPress: () => void
  disabled?: boolean
  testID: string
}

const OptionIcon = React.memo(
  ({ icon: Icon, isBadge }: Pick<AddAccountOption, 'icon' | 'isBadge'>) => {
    const { theme } = useTheme()

    return (
      <View
        style={[
          flexbox.center,
          {
            width: OPTION_ICON_TILE_SIZE,
            height: OPTION_ICON_TILE_SIZE,
            borderRadius: OPTION_ICON_TILE_SIZE / 2,
            // White on the grey card; a badge brings its own disc
            backgroundColor: isBadge ? 'transparent' : theme.primaryBackground
          }
        ]}
      >
        {isBadge ? (
          <Icon width={OPTION_BADGE_ICON_SIZE} height={OPTION_BADGE_ICON_SIZE} />
        ) : (
          <Icon width={OPTION_ICON_SIZE} height={OPTION_ICON_SIZE} />
        )}
      </View>
    )
  }
)

const selectSeeds = (state: AllControllersMappingType['KeystoreController']) => state.seeds

const AddAccount = ({
  sheetRef,
  closeBottomSheet,
  showImportOnly
}: {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  showImportOnly?: boolean
}) => {
  const { t } = useTranslation()
  const { goToNextRoute } = useOnboardingNavigation()
  const initAccountPicker = useAccountPickerHardwareInit()
  // Trezor connects from here, as its own window asks for the device
  const connectHardwareWallet = useCallback(
    (type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR') =>
      initAccountPicker({ type }).catch((error) => {
        // The controller reports its own failures
        console.error('Failed to set the account picker up for the hardware wallet', error)
      }),
    [initAccountPicker]
  )
  const { createNewSeedAccount, isCreating: isCreatingNewSeedAccount } = useCreateNewSeedAccount()
  const { scanCard } = useNfcAccountImport()

  const {
    ref: seedPhraseSheetRef,
    open: openSeedPhraseBottomSheet,
    close: closeSeedPhraseBottomSheet
  } = useSheetRef()
  const {
    ref: privacyPoolsSheetRef,
    open: openPrivacyPoolsBottomSheet,
    close: closePrivacyPoolsBottomSheet
  } = useSheetRef()
  const { state: seeds } = useController('KeystoreController', selectSeeds)

  // Both sheets close as the flow moves on to the personalize step
  const handlePrivacyPoolsFlowStart = useCallback(() => {
    closePrivacyPoolsBottomSheet()
    closeBottomSheet()
  }, [closeBottomSheet, closePrivacyPoolsBottomSheet])

  const optionsCreate = useMemo<AddAccountOption[]>(
    () => [
      {
        key: 'stored',
        title: t('Add from stored recovery phrases'),
        subtitle: t('Use a phrase already saved in Ambire'),
        icon: AddFromCurrentRecoveryPhraseIcon,
        onPress: openSeedPhraseBottomSheet,
        disabled: !seeds.length,
        testID: 'add-from-current-recovery-phrase'
      },
      ...(!showImportOnly
        ? [
            {
              key: 'create',
              title: t('Create new recovery phrase'),
              subtitle: t('Start fresh with a brand new account'),
              icon: PlusCircleIcon,
              onPress: createNewSeedAccount,
              disabled: isCreatingNewSeedAccount,
              testID: 'create-new-recovery-phrase'
            },
            {
              key: 'create-safe',
              title: t('Create new Safe account'),
              subtitle: t('Shared by several owners, who approve together'),
              icon: SafeBadgeIcon,
              isBadge: true,
              onPress: () => goToNextRoute(ROUTES.safeCreate),
              testID: 'create-safe'
            }
          ]
        : []),
      // Extension only for now
      ...(isPrivacyPoolsSupported && !showImportOnly
        ? [
            {
              key: 'privacy-pools',
              title: t('Add a Privacy Pools account'),
              subtitle: t('For sending and receiving privately'),
              icon: PrivacyPoolsIcon,
              onPress: openPrivacyPoolsBottomSheet,
              testID: 'add-privacy-pools-account'
            }
          ]
        : [])
    ],
    [
      createNewSeedAccount,
      goToNextRoute,
      isCreatingNewSeedAccount,
      openPrivacyPoolsBottomSheet,
      openSeedPhraseBottomSheet,
      seeds.length,
      showImportOnly,
      t
    ]
  )

  const optionsImport = useMemo<AddAccountOption[]>(
    () => [
      {
        key: 'recovery-phrase',
        title: t('Recovery phrase'),
        subtitle: t('The 12 or 24 words from another wallet'),
        icon: SeedPhraseIcon,
        onPress: () => goToNextRoute(ROUTES.importSeedPhrase),
        testID: 'import-recovery-phrase'
      },
      {
        key: 'private-key',
        title: t('Private key'),
        subtitle: t('A single account from another wallet'),
        icon: PrivateKeyIcon,
        onPress: () => goToNextRoute(ROUTES.importPrivateKey),
        testID: 'import-private-key'
      },
      ...(!isMobile
        ? [
            {
              key: 'json-backup-file',
              title: t('JSON backup file'),
              subtitle: t('An Ambire account saved as a file'),
              icon: ImportJsonIcon,
              onPress: () => goToNextRoute(ROUTES.importSmartAccountJson),
              testID: 'import-json-backup-file'
            }
          ]
        : []),
      {
        key: 'import-safe-by-address',
        title: t('Safe account'),
        subtitle: t('Enter the address of a shared account'),
        icon: SafeBadgeIcon,
        isBadge: true,
        onPress: () => goToNextRoute(ROUTES.safeImportAddress),
        testID: 'import-safe-by-address'
      },
      {
        key: 'import-safe-by-owner',
        title: t('Safe accounts by owner'),
        subtitle: t('Find the shared accounts one of yours owns'),
        icon: SafeBadgeIcon,
        isBadge: true,
        onPress: () => goToNextRoute(ROUTES.safeImportByOwner),
        testID: 'import-safe-by-owner'
      }
    ],
    [goToNextRoute, t]
  )

  const optionsHW = useMemo<AddAccountOption[]>(() => {
    const usbSubtitle = t('Connect with a USB cable')

    if (isMobile)
      return [
        {
          key: 'ledger',
          title: t('Ledger'),
          subtitle: t('Connect with Bluetooth'),
          icon: LedgerBadgeIcon,
          isBadge: true,
          onPress: () => {
            goToNextRoute(ROUTES.ledgerConnect)
          },
          testID: 'ledger-option'
        },
        {
          key: 'trezor',
          title: t('Trezor'),
          subtitle: t('Connect through the Trezor Suite app'),
          icon: TrezorBadgeIcon,
          isBadge: true,
          onPress: () => {
            goToNextRoute(ROUTES.trezorConnect)
          },
          testID: 'trezor-option'
        },
        {
          key: 'lattice',
          title: t('GridPlus'),
          subtitle: t('Pair with the code shown on the device'),
          icon: GridPlusBadgeIcon,
          isBadge: true,
          onPress: () => {
            goToNextRoute(ROUTES.latticeConnect)
          },
          testID: 'lattice-option'
        },
        {
          key: 'qr',
          title: t('QR-based'),
          subtitle: t('Keystone and other wallets that use QR codes'),
          icon: QrBadgeIcon,
          isBadge: true,
          onPress: () => {
            goToNextRoute(ROUTES.qrConnect)
          },
          testID: 'qr-option'
        }
      ]

    return [
      ...(isAmbireIceEnabled
        ? [
            {
              key: 'ambire-ice',
              title: t('Ambire Ice'),
              subtitle: usbSubtitle,
              icon: AmbireIceBadgeIcon,
              isBadge: true,
              onPress: () => {
                goToNextRoute(WEB_ROUTES.ambireIceConnect)
              },
              testID: 'ambire-ice-option'
            }
          ]
        : []),
      {
        key: 'trezor',
        title: t('Trezor'),
        subtitle: usbSubtitle,
        icon: TrezorBadgeIcon,
        isBadge: true,
        onPress: () => {
          void connectHardwareWallet('MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR')
        },
        testID: 'trezor-option'
      },
      {
        key: 'ledger',
        title: t('Ledger'),
        subtitle: usbSubtitle,
        icon: LedgerBadgeIcon,
        isBadge: true,
        onPress: () => {
          goToNextRoute(ROUTES.ledgerConnect)
        },
        testID: 'ledger-option'
      },
      {
        key: 'onekey',
        title: t('OneKey'),
        subtitle: usbSubtitle,
        icon: OneKeyBadgeIcon,
        isBadge: true,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.oneKeyConnect)
        },
        testID: 'onekey-option'
      },
      {
        key: 'lattice',
        title: t('GridPlus'),
        subtitle: t('Pair with the code shown on the device'),
        icon: GridPlusBadgeIcon,
        isBadge: true,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.latticeConnect)
        },
        testID: 'lattice-option'
      },
      {
        key: 'qr',
        title: t('QR-based'),
        subtitle: t('Keystone and other wallets that use QR codes'),
        icon: QrBadgeIcon,
        isBadge: true,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.qrConnect)
        },
        testID: 'qr-option'
      },
      {
        key: 'pq1',
        title: t('PQ1 (post-quantum)'),
        subtitle: usbSubtitle,
        icon: PQ1BadgeIcon,
        isBadge: true,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.pq1Connect)
        },
        testID: 'pq1-option'
      }
    ]
  }, [connectHardwareWallet, goToNextRoute, t])

  const optionsNfc = useMemo<AddAccountOption[]>(() => {
    if (!isMobile) return []

    return NfcWalletConfigs.map(({ type, label }) => ({
      key: type,
      title: t(label),
      subtitle: t('Tap the card to the back of your phone'),
      icon: NfcWalletIcons[type],
      isBadge: true,
      onPress: () => {
        closeBottomSheet()
        scanCard(type)
      },
      testID: `${type}-option`
    }))
  }, [closeBottomSheet, scanCard, t])

  const optionsOther = useMemo<AddAccountOption[]>(
    () =>
      showImportOnly
        ? []
        : [
            {
              key: 'watch',
              title: t('Watch an address'),
              subtitle: t('Follow an account without being able to send'),
              icon: EyeIcon,
              onPress: () => goToNextRoute(ROUTES.viewOnlyAccountAdder),
              testID: 'watch-an-address-button'
            }
          ],
    [goToNextRoute, showImportOnly, t]
  )

  const sections = useMemo(
    () =>
      [
        { key: 'create', title: t('Create'), options: optionsCreate },
        { key: 'import', title: t('Import'), options: optionsImport },
        { key: 'hardware', title: t('Hardware wallet'), options: optionsHW },
        { key: 'nfc', title: t('NFC card'), options: optionsNfc },
        { key: 'other', title: t('Other'), options: optionsOther }
      ].filter(({ options }) => options.length),
    [optionsCreate, optionsHW, optionsImport, optionsNfc, optionsOther, t]
  )

  return (
    <BottomSheet
      id="add-account-bottom-sheet"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      containerInnerWrapperStyles={isWeb ? spacings.pr0 : {}}
    >
      <ModalHeader handleClose={closeBottomSheet} title={t('Add an account')} />
      <View style={{ rowGap: GROUP_GAP }}>
        {sections.map(({ key, title, options }) => (
          <ListSection key={key} title={title}>
            {options.map((option) => (
              <ListRow
                key={option.key}
                title={option.title}
                subtitle={option.subtitle}
                icon={<OptionIcon icon={option.icon} isBadge={option.isBadge} />}
                accessory="chevron"
                onPress={option.onPress}
                disabled={option.disabled}
                testID={option.testID}
              />
            ))}
          </ListSection>
        ))}
      </View>

      {isPrivacyPoolsSupported && !showImportOnly && (
        <AddPrivacyPoolsAccountBottomSheet
          sheetRef={privacyPoolsSheetRef}
          closeBottomSheet={closePrivacyPoolsBottomSheet}
          onFlowStart={handlePrivacyPoolsFlowStart}
        />
      )}
      <SavedSeedPhrasesBottomSheet
        sheetRef={seedPhraseSheetRef}
        open={openSeedPhraseBottomSheet}
        close={closeSeedPhraseBottomSheet}
        handleClose={closeSeedPhraseBottomSheet as any}
      />
    </BottomSheet>
  )
}

export default React.memo(AddAccount)
