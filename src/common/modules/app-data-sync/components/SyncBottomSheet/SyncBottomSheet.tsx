import React from 'react'
import { View } from 'react-native'
import Svg, { Line, SvgProps } from 'react-native-svg'

import BrowserWindowIcon from '@common/assets/svg/BrowserWindowIcon'
import ExportIcon from '@common/assets/svg/ExportIcon'
import ImportIcon from '@common/assets/svg/ImportIcon'
import PhoneIcon from '@common/assets/svg/PhoneIcon'
import SyncIcon from '@common/assets/svg/SyncIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import ListRow, { ListRowIconTile } from '@common/components/ListRow'
import ListSection from '@common/components/ListSection'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { FIELD_LABEL_GAP, SPACING_LG, SPACING_TY, SPACING_XL } from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

const DEVICE_SIZE = 64
const DEVICE_ICON_SIZE = 32
const SYNC_CIRCLE_SIZE = 48
const SYNC_ICON_SIZE = 20
const LINK_WIDTH = 22
const LINK_LINE = 2
const LABEL_LINE_HEIGHT = 16
// Wider than the circle, so a long name stays on one line under it
const LABEL_WIDTH = 120

/**
 * One end of the sync: a grey circle with the device and its name under it. The name hangs under
 * the circle out of the layout, so a longer one doesn't push the picture off centre
 */
const Device = ({ icon: Icon, label }: { icon: React.FC<SvgProps>; label: string }) => {
  const { theme } = useTheme()

  return (
    <View>
      <View
        style={[
          flexbox.center,
          {
            width: DEVICE_SIZE,
            height: DEVICE_SIZE,
            borderRadius: DEVICE_SIZE / 2,
            backgroundColor: theme.secondaryBackground
          }
        ]}
      >
        <Icon width={DEVICE_ICON_SIZE} height={DEVICE_ICON_SIZE} />
      </View>
      {/* The box, not the text, is wider than the circle: web caps a one-line text at its parent */}
      <View
        style={[
          flexbox.alignCenter,
          {
            position: 'absolute',
            top: DEVICE_SIZE + FIELD_LABEL_GAP,
            left: (DEVICE_SIZE - LABEL_WIDTH) / 2,
            width: LABEL_WIDTH
          }
        ]}
      >
        <Text
          type="caption"
          weight="medium"
          appearance="secondaryText"
          numberOfLines={1}
          style={{ lineHeight: LABEL_LINE_HEIGHT, textAlign: 'center' }}
        >
          {label}
        </Text>
      </View>
    </View>
  )
}

/** The dashed line between a device and the sync circle, level with the devices' middle */
const Link = () => {
  const { theme } = useTheme()

  return (
    <Svg width={LINK_WIDTH} height={LINK_LINE} style={{ marginTop: (DEVICE_SIZE - LINK_LINE) / 2 }}>
      <Line
        x1={0}
        y1={LINK_LINE / 2}
        x2={LINK_WIDTH}
        y2={LINK_LINE / 2}
        stroke={theme.accentBorder as string}
        strokeWidth={LINK_LINE}
        strokeDasharray="4 3"
      />
    </Svg>
  )
}

/** The other device and this one, linked through the accent sync circle */
const SyncDevices = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const otherDevice = isMobile
    ? { icon: BrowserWindowIcon, label: t('Extension') }
    : { icon: PhoneIcon, label: t('Phone') }
  const thisDevice = isMobile
    ? { icon: PhoneIcon, label: t('This phone') }
    : { icon: BrowserWindowIcon, label: t('This extension') }

  return (
    <View
      aria-hidden
      style={[
        flexbox.directionRow,
        flexbox.justifyCenter,
        {
          columnGap: SPACING_TY,
          paddingTop: SPACING_LG,
          // Room for the devices' names, which are out of the layout
          paddingBottom: FIELD_LABEL_GAP + LABEL_LINE_HEIGHT + SPACING_XL + SPACING_TY
        }
      ]}
    >
      <Device icon={otherDevice.icon} label={otherDevice.label} />
      <Link />
      <View
        style={[
          flexbox.center,
          {
            width: SYNC_CIRCLE_SIZE,
            height: SYNC_CIRCLE_SIZE,
            borderRadius: SYNC_CIRCLE_SIZE / 2,
            // Centred on the devices' circles
            marginTop: (DEVICE_SIZE - SYNC_CIRCLE_SIZE) / 2,
            backgroundColor: theme.primaryAccent,
            boxShadow: `0 8px 20px ${hexToRgba(theme.shadowTone as string, 0.3)}`
          }
        ]}
      >
        <SyncIcon width={SYNC_ICON_SIZE} height={SYNC_ICON_SIZE} color={theme.onAccent} />
      </View>
      <Link />
      <Device icon={thisDevice.icon} label={thisDevice.label} />
    </View>
  )
}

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
      <SyncDevices />
      <ListSection>
        <ListRow
          title={isMobile ? t('Export to extension') : t('Export to mobile')}
          subtitle={
            isMobile
              ? t('Send accounts from this phone to the extension')
              : t('Send accounts from this extension to your phone')
          }
          icon={<ListRowIconTile icon={ExportIcon} />}
          accessory="chevron"
          onPress={onExportPress}
          testID="sync-export-option"
        />
        <ListRow
          title={isMobile ? t('Import from extension') : t('Import from mobile')}
          subtitle={
            isMobile
              ? t('Bring accounts from the extension to this phone')
              : t('Bring accounts from your phone to this extension')
          }
          icon={<ListRowIconTile icon={ImportIcon} />}
          accessory="chevron"
          onPress={onImportPress}
          testID="sync-import-option"
        />
      </ListSection>
    </BottomSheet>
  )
}

export default React.memo(SyncBottomSheet)
