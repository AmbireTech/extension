import React from 'react'

import ExportIcon from '@common/assets/svg/ExportIcon'
import ImportIcon from '@common/assets/svg/ImportIcon'
import SyncDevicesIcon from '@common/assets/svg/SyncDevicesIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import SheetHeroIcon from '@common/components/SheetHeroIcon'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'

interface Props {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  onExportPress: () => void
  onImportPress: () => void
}

/**
 * Entry point of the app data sync, shown by both products: it only asks in which
 * direction the data should move. What happens next is up to the platform - the
 * extension opens a page, the mobile app opens another bottom sheet.
 */
const SyncBottomSheet = ({ sheetRef, closeBottomSheet, onExportPress, onImportPress }: Props) => {
  const { t } = useTranslation()

  return (
    <BottomSheet id="app-data-sync" sheetRef={sheetRef} closeBottomSheet={closeBottomSheet}>
      <ModalHeader
        handleClose={closeBottomSheet}
        title={isMobile ? t('Sync with extension') : t('Sync with mobile')}
      />
      <SheetHeroIcon Icon={SyncDevicesIcon} />
      <Button
        type="secondary"
        text={isMobile ? t('Export to extension') : t('Export to mobile')}
        onPress={onExportPress}
        childrenPosition="left"
        testID="sync-export-option"
      >
        <ExportIcon width={20} height={20} />
      </Button>
      <Button
        type="secondary"
        text={isMobile ? t('Import from extension') : t('Import from mobile')}
        onPress={onImportPress}
        childrenPosition="left"
        hasBottomSpacing={false}
        testID="sync-import-option"
      >
        <ImportIcon width={20} height={20} />
      </Button>
    </BottomSheet>
  )
}

export default React.memo(SyncBottomSheet)
