import { memo, useCallback, useMemo, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import { APP_DATA_SYNC_UR_TYPE } from '@ambire-common/libs/appDataSync/appDataSync'
import ambireMobilePhoneMockup from '@common/assets/images/how-to-sync-on-mobile.png'
import AppStoreBadgeIcon from '@common/assets/svg/AppStoreBadgeIcon'
import GooglePlayBadgeIcon from '@common/assets/svg/GooglePlayBadgeIcon'
import ShieldInvisibilityIcon from '@common/assets/svg/ShieldInvisibilityIcon'
import Alert from '@common/components/Alert'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import { HEADER_BUTTON_SIZE } from '@common/components/HeaderButton'
import Panel from '@common/components/Panel'
import { PanelBackButton, PanelTitle } from '@common/components/Panel/Panel'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import SelectDataToSyncSheet from '@common/modules/app-data-sync/components/SelectDataToSyncSheet'
import {
  APP_DATA_SYNC_QR_CAPACITY,
  APP_DATA_SYNC_QR_INTERVAL
} from '@common/modules/app-data-sync/consts'
import useAppDataSyncExport from '@common/modules/app-data-sync/hooks/useAppDataSyncExport'
import AnimatedQrCode from '@common/modules/hardware-wallets/components/AnimatedQrCode'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings, { SPACING_SM, SPACING_TY, SPACING_XL } from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { TabLayoutContainer, TabLayoutWrapperMainContent } from '@web/components/TabLayoutWrapper'

import getStyles from './styles'

import type { ImageSourcePropType, LayoutChangeEvent } from 'react-native'
const PANEL_WIDTH = 400
const PHONE_MOCKUP_HEIGHT = 300
// The panels shrink below `PANEL_WIDTH` on narrower screens, so the QR code is sized from
// the space its container actually got instead of from the constant, otherwise its white
// quiet zone spills over the horizontal padding of the card
// Two lines of the caption, as the summary of what is selected wraps once it names the settings,
// networks or Address Book too. The cards are a line taller instead of the QR code smaller.
const CAPTION_LINE_HEIGHT = 21
const CAPTION_ROW_HEIGHT = 32 + CAPTION_LINE_HEIGHT
// The two steps keep the same vertical rhythm, so the titles and the row under them line
// up. Both are the height of the taller side: the back button for the titles, a store
// tile for the row under them.
const TITLE_ROW_HEIGHT = HEADER_BUTTON_SIZE
const SECOND_ROW_MIN_HEIGHT = 52
// Dummy value rendered behind the scrim before the accounts are picked, so the
// placeholder hints at a QR code instead of showing a flat empty box.
const PLACEHOLDER_QR_VALUE = '0123456789ABCDEF'.repeat(24)

const ExportToMobileScreen = () => {
  const { t } = useTranslation()
  const { theme, themeType, styles } = useTheme(getStyles)
  const { navigate, goBack, canGoBack } = useNavigation()
  const { minHeightSize } = useWindowSize()
  const {
    accounts,
    selectedAddrs,
    selectionSummary,
    areAllSelected,
    hasSelection,
    selectedSeedsCount,
    includeSeeds,
    toggleIncludeSeeds,
    syncOptions,
    toggleSyncOption,
    toggleAccount,
    toggleAll,
    prepareExport,
    isPreparing,
    qrCbor
  } = useAppDataSyncExport()
  const { ref: sheetRef, open: openSelectSheet, close: closeSelectSheet } = useSheetRef()
  const [qrSize, setQrSize] = useState(0)

  // The QR code is square, so it takes the smaller of the two sides its container got. The
  // caption above it is a part of that container, so its row is left out of the height.
  const handleQrContainerLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout

    setQrSize(Math.max(0, Math.min(width, height - CAPTION_ROW_HEIGHT)))
  }, [])

  // The card is already white on the light theme, so the QR's own white quiet zone is
  // invisible there - drop it and let the code fill that space instead.
  const qrQuietZone = themeType === THEME_TYPES.LIGHT ? 0 : undefined

  const [bindQrPlaceholderAnim, qrPlaceholderAnimStyle] = useCustomHover({
    property: 'opacity',
    values: { from: 1, to: 0.8 }
  })

  const handleConfirmSelection = useCallback(async () => {
    closeSelectSheet()
    await prepareExport()
  }, [closeSelectSheet, prepareExport])

  // Going back instead of navigating, so the screen the user came from doesn't end up with
  // this one still ahead of it in the history.
  const handleBackButtonPress = useCallback(() => {
    if (canGoBack) return goBack()

    // Opened in a fresh tab, whose history holds this screen only, so it is replaced
    // instead of pushed over and the account select screen is pointed at the dashboard
    navigate(WEB_ROUTES.accountSelect, {
      replace: true,
      state: { backTo: WEB_ROUTES.dashboard }
    })
  }, [canGoBack, goBack, navigate])

  // `TabLayoutWrapperMainContent` applies this to the onboarding routes only, and the
  // export is not one of them, so the panels sit where the onboarding ones do
  const contentContainerStyle = useMemo(
    () => (minHeightSize('xl') ? spacings.pv : spacings.pt2Xl),
    [minHeightSize]
  )

  // The onboarding panels' own min height, plus the second line of the caption
  const panelStyle = useMemo(
    () => [flexbox.flex1, { minHeight: (minHeightSize(620) ? 520 : 560) + CAPTION_LINE_HEIGHT }],
    [minHeightSize]
  )

  // A filled tile rather than a border, which `secondaryBorder` makes invisible on the
  // white card of the light theme
  const storeBadgeStyle = {
    ...flexbox.flex1,
    ...flexbox.center,
    ...spacings.pvSm,
    backgroundColor: theme.secondaryBackground,
    borderRadius: BORDER_RADIUS_INNER_CARD
  }

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground} width="lg">
      <TabLayoutWrapperMainContent withScroll={false} contentContainerStyle={contentContainerStyle}>
        {/* The two steps are separate cards next to each other, so neither of them scrolls */}
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignSelfCenter,
            { columnGap: SPACING_XL, maxWidth: PANEL_WIDTH * 2 + SPACING_XL }
          ]}
        >
          <Panel type="onboarding" spacingsSize="small" panelWidth={PANEL_WIDTH} style={panelStyle}>
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                spacings.mbLg,
                { height: TITLE_ROW_HEIGHT, columnGap: SPACING_TY }
              ]}
            >
              <PanelBackButton onPress={handleBackButtonPress} />
              <PanelTitle title={t('1. Download Ambire mobile')} size={16} />
              <View style={{ width: HEADER_BUTTON_SIZE }} />
            </View>
            {/* Labels only - the store listings are not live yet */}
            <View
              style={[
                flexbox.directionRow,
                flexbox.justifyCenter,
                spacings.mbLg,
                { columnGap: SPACING_SM, minHeight: SECOND_ROW_MIN_HEIGHT }
              ]}
            >
              <View style={storeBadgeStyle}>
                <AppStoreBadgeIcon />
              </View>
              <View style={storeBadgeStyle}>
                <GooglePlayBadgeIcon />
              </View>
            </View>
            <Image
              source={ambireMobilePhoneMockup as ImageSourcePropType}
              style={{ flex: 1, width: '100%', minHeight: PHONE_MOCKUP_HEIGHT }}
              resizeMode="contain"
            />
          </Panel>

          <Panel type="onboarding" spacingsSize="small" panelWidth={PANEL_WIDTH} style={panelStyle}>
            {/* `PanelTitle` carries `flex: 1`, which stretches it down the whole card
            unless it sits in a row of its own */}
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                spacings.mbLg,
                { height: TITLE_ROW_HEIGHT }
              ]}
            >
              <PanelTitle title={t('2. Scan with Ambire mobile')} size={16} />
            </View>
            <View
              style={[flexbox.justifyCenter, spacings.mbTy, { minHeight: SECOND_ROW_MIN_HEIGHT }]}
            >
              <Alert
                testID="sync-qr-warning"
                type="info"
                size="sm"
                style={spacings.pvTy}
                title={t(
                  'Your QR code includes sensitive information. Do not share it with anyone.'
                )}
              />
            </View>

            {/* The QR code (and the placeholder standing in for it) sits at the bottom of the
            card, so the space the warning leaves over is above it, where the caption goes */}
            <View
              style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyEnd]}
              onLayout={handleQrContainerLayout}
            >
              {qrCbor ? (
                <>
                  <Text
                    fontSize={14}
                    appearance="secondaryText"
                    style={[spacings.mbTy, text.center]}
                  >
                    {selectionSummary}{' '}
                    <Text
                      fontSize={14}
                      weight="medium"
                      underline
                      onPress={openSelectSheet as any}
                      color={theme.primaryAccent}
                    >
                      {t('Edit')}
                    </Text>{' '}
                    {t('your selection')}
                  </Text>
                  <AnimatedQrCode
                    type={APP_DATA_SYNC_UR_TYPE}
                    cbor={qrCbor}
                    size={qrSize}
                    capacity={APP_DATA_SYNC_QR_CAPACITY}
                    interval={APP_DATA_SYNC_QR_INTERVAL}
                    quietZone={qrQuietZone}
                  />
                </>
              ) : (
                <AnimatedPressable
                  testID="show-sync-qr-code"
                  onPress={openSelectSheet as any}
                  disabled={isPreparing}
                  style={[
                    flexbox.center,
                    qrPlaceholderAnimStyle,
                    {
                      // Exactly the box the QR code it stands in for will take
                      width: qrSize,
                      height: qrSize,
                      borderRadius: BORDER_RADIUS_INNER_CARD,
                      overflow: 'hidden',
                      backgroundColor: theme.tertiaryBackground
                    }
                  ]}
                  {...bindQrPlaceholderAnim}
                >
                  <View
                    style={[StyleSheet.absoluteFill, flexbox.center, styles.blurredPlaceholderQr]}
                    pointerEvents="none"
                  >
                    <QRCode value={PLACEHOLDER_QR_VALUE} size={qrSize} quietZone={0} ecl="L" />
                  </View>
                  <View
                    style={[StyleSheet.absoluteFill, { backgroundColor: theme.backdrop }]}
                    pointerEvents="none"
                  />
                  {/* An `<svg>` is not positioned, so the absolutely positioned layers above
                  would paint over the icon without a wrapper of its own to lift it */}
                  <View style={[flexbox.center, spacings.phXl, { zIndex: 1 }]}>
                    <ShieldInvisibilityIcon color={theme.neutral200} width={44} height={50} />
                    <Text
                      fontSize={14}
                      weight="medium"
                      color={theme.neutral200}
                      style={[spacings.mtSm, text.center]}
                    >
                      {isPreparing
                        ? t('Preparing the QR codes...')
                        : t('Click to select what to export and show the QR codes')}
                    </Text>
                  </View>
                </AnimatedPressable>
              )}
            </View>
          </Panel>
        </View>
      </TabLayoutWrapperMainContent>

      <SelectDataToSyncSheet
        sheetRef={sheetRef}
        closeBottomSheet={closeSelectSheet}
        accounts={accounts}
        selectedAddrs={selectedAddrs}
        areAllSelected={areAllSelected}
        hasSelection={hasSelection}
        selectedSeedsCount={selectedSeedsCount}
        includeSeeds={includeSeeds}
        onToggleIncludeSeeds={toggleIncludeSeeds}
        syncOptions={syncOptions}
        onToggleSyncOption={toggleSyncOption}
        onToggleAccount={toggleAccount}
        onToggleAll={toggleAll}
        onConfirm={handleConfirmSelection}
        isConfirmDisabled={isPreparing}
      />
    </TabLayoutContainer>
  )
}

export default memo(ExportToMobileScreen)
