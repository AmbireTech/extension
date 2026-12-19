import React, { memo, RefObject, useCallback, useMemo } from 'react'
import { View } from 'react-native'

import {
  NAME_SERVICE_IDS,
  NAME_SERVICE_LABELS,
  NameServiceId
} from '@ambire-common/services/nameResolvers'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import GroupedToggleRow, { GROUPED_CARD_STYLE } from '@common/components/GroupedToggleRow'
import NameServiceIcon from '@common/components/NameServiceIcon'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useEnabledNameServices from '@common/hooks/useEnabledNameServices'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import { ROUTES } from '@common/modules/router/constants/common'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const SHEET_STYLE = isWeb ? { width: '100%' as const, maxWidth: 480 } : undefined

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
  hasSeparator,
  setNameServiceEnabled
}: {
  id: NameServiceId
  isEnabled: boolean
  hasSeparator: boolean
  setNameServiceEnabled: (id: NameServiceId, isEnabled: boolean) => void
}) => {
  const { t } = useTranslation()
  const onToggle = useCallback(
    (nextIsEnabled: boolean) => setNameServiceEnabled(id, nextIsEnabled),
    [id, setNameServiceEnabled]
  )

  return (
    <GroupedToggleRow
      icon={<NameServiceIcon id={id} />}
      title={NAME_SERVICE_LABELS[id]}
      subtitle={t('Names like {{examples}}', { examples: NAME_SERVICE_EXAMPLES[id] })}
      hasSeparator={hasSeparator}
      isOn={isEnabled}
      onToggle={onToggle}
      toggleTestID={`name-service-${id}-toggle`}
    />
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
      <Text fontSize={14} appearance="secondaryText" style={spacings.mbTy}>
        {t(SETTINGS_ITEMS.nameServices.description)}
      </Text>
      <View style={[GROUPED_CARD_STYLE, { backgroundColor: theme.secondaryBackground }]}>
        {NAME_SERVICE_IDS.map((id, index) => (
          <NameServiceRow
            key={id}
            id={id}
            isEnabled={!disabledNameServiceIds.includes(id)}
            hasSeparator={index < NAME_SERVICE_IDS.length - 1}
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
        <Text fontSize={14} weight="medium" color={theme.linkText}>
          {t('Privacy options for names')}
        </Text>
      </AnimatedPressable>
    </BottomSheet>
  )
}

export default memo(NameServicesBottomSheet)
