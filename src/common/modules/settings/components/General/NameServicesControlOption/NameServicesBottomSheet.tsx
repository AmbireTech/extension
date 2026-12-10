import React, { FC, memo, RefObject, useCallback, useMemo } from 'react'
import { View } from 'react-native'

import {
  NAME_SERVICE_IDS,
  NAME_SERVICE_LABELS,
  NameServiceId
} from '@ambire-common/services/nameResolvers'
import EnsIcon from '@common/assets/svg/EnsIcon'
import GnsIcon from '@common/assets/svg/GnsIcon'
import NamoshiIcon from '@common/assets/svg/NamoshiIcon'
import WnsIcon from '@common/assets/svg/WnsIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import FatToggle from '@common/components/FatToggle'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useEnabledNameServices from '@common/hooks/useEnabledNameServices'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { ROUTES } from '@common/modules/router/constants/common'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_SECONDARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

const SHEET_STYLE = isWeb ? { width: '100%' as const, maxWidth: 480 } : undefined
const ICON_SIZE = 24
// The same grouped card as the swap provider sheet: one card, each logo on a tile, rows split by a line
const GROUPED_CARD_RADIUS = 24
const ICON_TILE_STYLE = {
  width: 40,
  height: 40,
  borderRadius: BORDER_RADIUS_SECONDARY,
  ...flexbox.center
}
const ROW_STYLE = { columnGap: SPACING_SM }
const SEPARATOR_STYLE = { position: 'absolute' as const, top: 0, left: 0, right: 0, height: 1 }

const NAME_SERVICE_ICONS: Record<NameServiceId, FC> = {
  ens: () => <EnsIcon width={ICON_SIZE} height={ICON_SIZE} />,
  namoshi: () => <NamoshiIcon width={ICON_SIZE} height={ICON_SIZE} isActive />,
  gns: () => <GnsIcon width={ICON_SIZE} height={ICON_SIZE} isActive />,
  wns: () => <WnsIcon width={ICON_SIZE} height={ICON_SIZE} isActive />
}

/** Examples of the names each service owns, so the user knows which one a name belongs to */
const NAME_SERVICE_EXAMPLES: Record<NameServiceId, string> = {
  ens: '.eth',
  namoshi: '.btc, .citrea',
  gns: '.gwei',
  wns: '.wei'
}

const NameServiceRowComponent = ({
  id,
  isEnabled,
  isFirst,
  setNameServiceEnabled
}: {
  id: NameServiceId
  isEnabled: boolean
  isFirst: boolean
  setNameServiceEnabled: (id: NameServiceId, isEnabled: boolean) => void
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const onToggle = useCallback(
    (nextIsEnabled: boolean) => setNameServiceEnabled(id, nextIsEnabled),
    [id, setNameServiceEnabled]
  )
  const Icon = NAME_SERVICE_ICONS[id]

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, ROW_STYLE]}>
      <View style={[ICON_TILE_STYLE, { backgroundColor: theme.primaryBackground }]}>
        <Icon />
      </View>
      {/* The line starts after the logo, like an inset list separator */}
      <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}>
        {!isFirst && <View style={[SEPARATOR_STYLE, { backgroundColor: theme.hoverBackground }]} />}
        <View style={[flexbox.flex1, spacings.mrSm]}>
          <Text fontSize={15} weight="medium">
            {NAME_SERVICE_LABELS[id]}
          </Text>
          <Text fontSize={13} appearance="secondaryText" style={spacings.mtMi}>
            {t('Names like {{examples}}', { examples: NAME_SERVICE_EXAMPLES[id] })}
          </Text>
        </View>
        <FatToggle
          testID={`name-service-${id}-toggle`}
          isOn={isEnabled}
          onToggle={onToggle}
          trackStyle={spacings.mr0}
        />
      </View>
    </View>
  )
}

const NameServiceRow = memo(NameServiceRowComponent)

const NameServicesBottomSheet = ({
  sheetRef,
  closeBottomSheet
}: {
  sheetRef: RefObject<SheetRef | null>
  closeBottomSheet: () => void
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { navigate } = useNavigation()
  const [bindLinkAnim, linkAnimStyle] = useHover({ preset: 'opacityInverted' })
  const { disabledNameServiceIds, setNameServiceEnabled } = useEnabledNameServices()

  const openNamePrivacySettings = useCallback(() => {
    closeBottomSheet()
    navigate(ROUTES.optOuts, { state: { settingsItemId: 'namePrivacy' } })
  }, [closeBottomSheet, navigate])

  const headerComponent = useMemo(
    () => (
      <ModalHeader title={t(SETTINGS_ITEMS.nameServices.title)} handleClose={closeBottomSheet} />
    ),
    [closeBottomSheet, t]
  )

  return (
    <BottomSheet
      id="name-services-settings"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      adjustToContentHeight
      HeaderComponent={headerComponent}
      style={SHEET_STYLE}
    >
      <Text fontSize={13} appearance="secondaryText" style={spacings.mbTy}>
        {t(SETTINGS_ITEMS.nameServices.description)}
      </Text>
      <View
        style={[
          spacings.plSm,
          spacings.pr,
          { borderRadius: GROUPED_CARD_RADIUS, backgroundColor: theme.secondaryBackground }
        ]}
      >
        {NAME_SERVICE_IDS.map((id, index) => (
          <NameServiceRow
            key={id}
            id={id}
            isEnabled={!disabledNameServiceIds.includes(id)}
            isFirst={index === 0}
            setNameServiceEnabled={setNameServiceEnabled}
          />
        ))}
      </View>
      <AnimatedPressable
        style={[flexbox.alignSelfStart, spacings.mtSm, linkAnimStyle]}
        onPress={openNamePrivacySettings}
        testID="name-services-privacy-link"
        {...bindLinkAnim}
      >
        <Text fontSize={13} weight="medium" color={theme.linkText}>
          {t('Privacy options for names')}
        </Text>
      </AnimatedPressable>
    </BottomSheet>
  )
}

export default memo(NameServicesBottomSheet)
