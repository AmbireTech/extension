import React, { useCallback, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { useModalize } from 'react-native-modalize'

import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import AddFromCurrentRecoveryPhraseIcon from '@common/assets/svg/AddFromCurrentRecoveryPhraseIcon'
import AmbireLogoSquare from '@common/assets/svg/AmbireLogoSquare'
import GridPlusIcon from '@common/assets/svg/GridPlusIcon'
import HWIcon from '@common/assets/svg/HWIcon'
import ImportAccountIcon from '@common/assets/svg/ImportAccountIcon'
import ImportJsonIcon from '@common/assets/svg/ImportJsonIcon'
import LedgerBadgeIcon from '@common/assets/svg/LedgerBadgeIcon'
import NfcIcon from '@common/assets/svg/NfcIcon'
import OneKeyIcon from '@common/assets/svg/OneKeyIcon'
import PQ1BadgeIcon from '@common/assets/svg/PQ1BadgeIcon'
import PrivacyPoolsIcon from '@common/assets/svg/PrivacyPoolsIcon'
import PrivateKeyIcon from '@common/assets/svg/PrivateKeyIcon'
import ReceiveIcon from '@common/assets/svg/ReceiveIcon'
import SafeBadgeIcon, { SAFE_BRAND_GREEN } from '@common/assets/svg/SafeBadgeIcon'
import SeedPhraseIcon from '@common/assets/svg/SeedPhraseIcon'
import SingleKeyIcon from '@common/assets/svg/SingleKeyIcon'
import TrezorBadgeIcon from '@common/assets/svg/TrezorBadgeIcon'
import ViewOnlyIcon from '@common/assets/svg/ViewOnlyIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Option from '@common/components/Option'
import SoonBadge from '@common/components/SoonBadge'
import {
  isAmbireIceEnabled,
  isMobile,
  isPrivacyPoolsComingSoon,
  isPrivacyPoolsEnabled,
  isPrivacyPoolsSupported,
  isWeb
} from '@common/config/env'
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
import spacings from '@common/styles/spacings'

import ExpandableOptionSection from './ExpandableOptionSection'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const SAFE_DROPDOWN_ICON_PROPS = { color: SAFE_BRAND_GREEN }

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
  const { theme } = useTheme()
  const { goToNextRoute } = useOnboardingNavigation()
  const initAccountPicker = useAccountPickerHardwareInit()
  // Trezor and GridPlus connect from here, as their own windows ask for the device
  const connectHardwareWallet = useCallback(
    (
      type:
        | 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR'
        | 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE'
    ) =>
      initAccountPicker({ type }).catch((error) => {
        // The controller reports its own failures
        console.error('Failed to set the account picker up for the hardware wallet', error)
      }),
    [initAccountPicker]
  )
  const { createNewSeedAccount, isCreating: isCreatingNewSeedAccount } = useCreateNewSeedAccount()
  const { scanCard } = useNfcAccountImport()
  const [height, setHeight] = useState<number>(0)
  const scrollViewRef = useRef<any>(null)
  const [expandedDropdown, setExpandedDropdown] = useState<
    'import-acc' | 'connect-hw' | 'safe' | 'connect-nfc' | null
  >(null)

  const {
    ref: seedPhraseSheetRef,
    open: openSeedPhraseBottomSheet,
    close: closeSeedPhraseBottomSheet
  } = useModalize()
  const {
    ref: privacyPoolsSheetRef,
    open: openPrivacyPoolsBottomSheet,
    close: closePrivacyPoolsBottomSheet
  } = useModalize()
  const { state: seeds } = useController('KeystoreController', selectSeeds)

  // Both sheets close as the flow moves on to the personalize step
  const handlePrivacyPoolsFlowStart = useCallback(() => {
    closePrivacyPoolsBottomSheet()
    closeBottomSheet()
  }, [closeBottomSheet, closePrivacyPoolsBottomSheet])

  const optionsHW = useMemo(() => {
    if (isMobile)
      return [
        {
          key: 'ledger',
          text: t('Ledger'),
          icon: LedgerBadgeIcon,
          onPress: () => {
            goToNextRoute(ROUTES.ledgerConnect)
          },
          testID: 'ledger-option'
        },
        {
          key: 'trezor',
          text: t('Trezor'),
          icon: TrezorBadgeIcon,
          onPress: () => {
            goToNextRoute(ROUTES.trezorConnect)
          },
          testID: 'trezor-option'
        },
        {
          key: 'qr',
          text: t('QR-based'),
          icon: ReceiveIcon,
          onPress: () => {
            goToNextRoute(ROUTES.qrConnect)
          },
          testID: 'qr-option'
        }
      ]

    return [
      {
        key: 'trezor',
        text: t('Trezor'),
        icon: TrezorBadgeIcon,
        onPress: () => {
          void connectHardwareWallet('MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR')
        },
        testID: 'trezor-option'
      },
      ...(isAmbireIceEnabled
        ? [
            {
              key: 'ambire-ice',
              text: t('Ambire Ice'),
              icon: AmbireLogoSquare,
              // Monochrome like the other hardware wallet logos, not the logo's default purple tint
              iconProps: { color: theme.iconPrimary },
              onPress: () => {
                goToNextRoute(WEB_ROUTES.ambireIceConnect)
              },
              testID: 'ambire-ice-option'
            }
          ]
        : []),
      {
        key: 'ledger',
        text: t('Ledger'),
        icon: LedgerBadgeIcon,
        onPress: () => {
          goToNextRoute(ROUTES.ledgerConnect)
        },
        testID: 'ledger-option'
      },
      {
        key: 'onekey',
        text: t('OneKey'),
        icon: OneKeyIcon,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.oneKeyConnect)
        },
        testID: 'onekey-option'
      },
      {
        key: 'lattice',
        text: t('GridPlus'),
        icon: GridPlusIcon,
        onPress: () => {
          void connectHardwareWallet('MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE')
        },
        testID: 'lattice-option'
      },
      {
        key: 'qr',
        text: t('QR-based'),
        icon: ReceiveIcon,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.qrConnect)
        },
        testID: 'qr-option'
      },
      {
        key: 'pq1',
        text: t('PQ1 (post-quantum)'),
        icon: PQ1BadgeIcon,
        onPress: () => {
          goToNextRoute(WEB_ROUTES.pq1Connect)
        },
        testID: 'pq1-option'
      }
    ]
  }, [connectHardwareWallet, goToNextRoute, t, theme.iconPrimary])

  const optionsNfc = useMemo(() => {
    if (!isMobile) return []

    return NfcWalletConfigs.map(({ type, label }) => ({
      key: type,
      text: t(label),
      icon: NfcWalletIcons[type],
      onPress: () => {
        closeBottomSheet()
        scanCard(type)
      },
      testID: `${type}-option`
    }))
  }, [closeBottomSheet, scanCard, t])

  const optionsSafe = useMemo(
    () => [
      ...(!showImportOnly
        ? [
            {
              key: 'create-safe',
              text: t('Create'),
              icon: AddCircularIcon,
              onPress: () => goToNextRoute(ROUTES.safeCreate),
              testID: 'create-safe'
            }
          ]
        : []),
      {
        key: 'import-safe-by-address',
        text: t('Import by address'),
        icon: ImportAccountIcon,
        onPress: () => goToNextRoute(ROUTES.safeImportAddress),
        testID: 'import-safe-by-address'
      },
      {
        key: 'import-safe-by-owner',
        text: t('Import by owner'),
        icon: SingleKeyIcon,
        onPress: () => goToNextRoute(ROUTES.safeImportByOwner),
        testID: 'import-safe-by-owner'
      }
    ],
    [goToNextRoute, showImportOnly, t]
  )

  const optionsImportAccount = useMemo(() => {
    return [
      {
        key: 'recovery-phrase',
        text: t('Recovery phrase'),
        icon: SeedPhraseIcon,
        onPress: () => goToNextRoute(ROUTES.importSeedPhrase),
        testID: 'import-recovery-phrase'
      },
      {
        key: 'private-key',
        text: t('Private key'),
        icon: PrivateKeyIcon,
        onPress: () => goToNextRoute(ROUTES.importPrivateKey),
        testID: 'import-private-key'
      },
      ...(!isMobile
        ? [
            {
              key: 'json-backup-file',
              text: t('JSON backup file'),
              icon: ImportJsonIcon,
              onPress: () => goToNextRoute(ROUTES.importSmartAccountJson),
              testID: 'import-json-backup-file'
            }
          ]
        : [])
    ]
  }, [goToNextRoute, t])

  return (
    <BottomSheet
      id="add-account-bottom-sheet"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      scrollViewProps={
        isWeb
          ? {
              // Prevent the scroll view from expanding when a dropdown is open
              style: { maxHeight: height },
              showsVerticalScrollIndicator: false
            }
          : undefined
      }
      scrollViewRef={scrollViewRef}
      containerInnerWrapperStyles={isWeb ? spacings.pr0 : {}}
    >
      <View
        onLayout={(e) => {
          if (height) return

          setHeight(e.nativeEvent.layout.height)
        }}
      >
        <ModalHeader handleClose={closeBottomSheet} title={t('Add an account')} />
        <Option
          text={t('Add from stored recovery phrases')}
          disabled={!seeds.length}
          icon={AddFromCurrentRecoveryPhraseIcon}
          onPress={openSeedPhraseBottomSheet as any}
          testID="add-from-current-recovery-phrase"
          status="none"
        />
        {!showImportOnly && (
          <Option
            text={t('Create new recovery phrase')}
            icon={AddCircularIcon}
            onPress={createNewSeedAccount}
            testID="create-new-recovery-phrase"
            status="none"
            disabled={isCreatingNewSeedAccount}
          />
        )}
        {/* Extension only for now. Where not released yet, only a teaser that cannot be opened */}
        {isPrivacyPoolsSupported && !showImportOnly && (
          <Option
            // The teaser doesn't say which privacy provider is coming
            text={
              isPrivacyPoolsComingSoon
                ? t('Add a private account')
                : t('Add a Privacy Pools account')
            }
            icon={PrivacyPoolsIcon}
            onPress={openPrivacyPoolsBottomSheet as any}
            testID="add-privacy-pools-account"
            status="none"
            disabled={isPrivacyPoolsComingSoon}
            badge={isPrivacyPoolsComingSoon ? <SoonBadge /> : undefined}
          />
        )}
        <ExpandableOptionSection
          dropdownText={t('Import an account')}
          dropdownIcon={ImportAccountIcon}
          dropdownTestID="import-account"
          options={optionsImportAccount}
          scrollViewRef={scrollViewRef}
          isExpanded={expandedDropdown === 'import-acc'}
          setIsExpanded={(isExpanded) => setExpandedDropdown(isExpanded ? 'import-acc' : null)}
        />
        {!!optionsHW.length && (
          <ExpandableOptionSection
            dropdownText={t('Connect a hardware wallet')}
            dropdownIcon={HWIcon}
            dropdownTestID="connect-hardware-wallet"
            options={optionsHW}
            scrollViewRef={scrollViewRef}
            isExpanded={expandedDropdown === 'connect-hw'}
            setIsExpanded={(isExpanded) => setExpandedDropdown(isExpanded ? 'connect-hw' : null)}
          />
        )}
        <ExpandableOptionSection
          dropdownText={t('Safe accounts')}
          dropdownIcon={SafeBadgeIcon}
          // Keeps the Safe logo green instead of the generic icon and hover colors
          dropdownIconProps={SAFE_DROPDOWN_ICON_PROPS}
          dropdownTestID="safe-accounts"
          options={optionsSafe}
          scrollViewRef={scrollViewRef}
          isExpanded={expandedDropdown === 'safe'}
          setIsExpanded={(isExpanded) => setExpandedDropdown(isExpanded ? 'safe' : null)}
        />
        {!!optionsNfc.length && (
          <ExpandableOptionSection
            dropdownText={t('Connect an NFC card')}
            dropdownIcon={NfcIcon}
            dropdownTestID="connect-nfc-card"
            options={optionsNfc}
            scrollViewRef={scrollViewRef}
            isExpanded={expandedDropdown === 'connect-nfc'}
            setIsExpanded={(isExpanded) => setExpandedDropdown(isExpanded ? 'connect-nfc' : null)}
          />
        )}
        {!showImportOnly && (
          <Option
            text={t('Watch an address')}
            icon={ViewOnlyIcon}
            onPress={() => goToNextRoute(ROUTES.viewOnlyAccountAdder)}
            testID="watch-an-address-button"
            status="none"
          />
        )}
      </View>

      {isPrivacyPoolsEnabled && !showImportOnly && (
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
