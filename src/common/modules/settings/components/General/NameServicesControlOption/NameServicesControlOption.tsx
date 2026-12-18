import React, { useMemo } from 'react'
import { View } from 'react-native'

import PrivacyItemIcon from '@common/assets/svg/PrivacyItemIcon'
import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import ControlOption from '@common/components/ControlOption'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useEnabledNameServices from '@common/hooks/useEnabledNameServices'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import NameServicesBottomSheet from './NameServicesBottomSheet'

/** How many service names the summary lists before it shows only how many more are on */
const SUMMARY_MAX_LABELS = 2

const NameServicesControlOption = () => {
  const { t } = useTranslation()
  const { ref: sheetRef, open: openSheet, close: closeSheet } = useSheetRef()
  const { enabledNameServiceLabels, disabledNameServiceIds } = useEnabledNameServices()

  const summary = useMemo(() => {
    if (!enabledNameServiceLabels.length) return t('All off')
    if (!disabledNameServiceIds.length) return t('All on')

    const listedLabels = enabledNameServiceLabels.slice(0, SUMMARY_MAX_LABELS).join(', ')
    const hiddenCount = enabledNameServiceLabels.length - SUMMARY_MAX_LABELS
    if (hiddenCount <= 0) return listedLabels

    return `${listedLabels} +${hiddenCount}`
  }, [enabledNameServiceLabels, disabledNameServiceIds.length, t])

  return (
    <>
      <ControlOption
        style={spacings.mbTy}
        settingsItemId="nameServices"
        title={t(SETTINGS_ITEMS.nameServices.title)}
        description={t(SETTINGS_ITEMS.nameServices.description)}
        renderIcon={<PrivacyItemIcon type="at" width={24} height={24} />}
        onPress={openSheet}
        testID="name-services-setting"
      >
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          <Text fontSize={14} appearance="secondaryText" style={spacings.mrSm}>
            {summary}
          </Text>
          <ChevronRightIcon />
        </View>
      </ControlOption>
      <NameServicesBottomSheet sheetRef={sheetRef} closeBottomSheet={closeSheet} />
    </>
  )
}

export default React.memo(NameServicesControlOption)
