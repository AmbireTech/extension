import React from 'react'
import { StyleSheet, View } from 'react-native'

import ExportIcon from '@common/assets/svg/ExportIcon'
import ImportArrowIcon from '@common/assets/svg/ImportArrowIcon'
import SyncDevicesIcon from '@common/assets/svg/SyncDevicesIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

const HERO_SIZE = 88
const styles = StyleSheet.create({
  hero: {
    width: HERO_SIZE,
    height: HERO_SIZE,
    borderRadius: HERO_SIZE / 2,
    alignSelf: 'center'
  }
})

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
  const { theme } = useTheme()

  return (
    <BottomSheet id="app-data-sync" sheetRef={sheetRef} closeBottomSheet={closeBottomSheet}>
      <ModalHeader
        handleClose={closeBottomSheet}
        title={isMobile ? t('Sync with extension') : t('Sync with mobile')}
      />
      <View
        style={[
          styles.hero,
          flexbox.center,
          spacings.mbXl,
          { backgroundColor: hexToRgba(theme.primaryAccent, 0.12) }
        ]}
      >
        <SyncDevicesIcon width={HERO_SIZE / 2} height={HERO_SIZE / 2} color={theme.primaryAccent} />
      </View>
      <Button
        type="tertiary"
        text={isMobile ? t('Export to extension') : t('Export to mobile')}
        onPress={onExportPress}
        childrenPosition="left"
        testID="sync-export-option"
      >
        <ExportIcon width={20} height={20} style={spacings.mrTy} />
      </Button>
      <Button
        type="tertiary"
        text={isMobile ? t('Import from extension') : t('Import from mobile')}
        onPress={onImportPress}
        childrenPosition="left"
        hasBottomSpacing={false}
        testID="sync-import-option"
      >
        <ImportArrowIcon width={20} height={20} style={spacings.mrTy} />
      </Button>
    </BottomSheet>
  )
}

export default React.memo(SyncBottomSheet)
