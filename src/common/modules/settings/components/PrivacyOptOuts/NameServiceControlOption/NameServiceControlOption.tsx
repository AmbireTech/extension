import React, { FC, memo, useCallback } from 'react'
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
import FatToggle from '@common/components/FatToggle'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import SettingsSearchHighlight from '@common/modules/settings/components/SettingsSearchHighlight'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import useSettingsSearchTarget from '@common/modules/settings/hooks/useSettingsSearchTarget'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const ICON_SIZE = 20

const NAME_SERVICE_ICONS: Record<NameServiceId, FC> = {
  ens: () => <EnsIcon width={ICON_SIZE} height={ICON_SIZE} />,
  namoshi: () => <NamoshiIcon width={ICON_SIZE} height={ICON_SIZE} isActive />,
  gns: () => <GnsIcon width={ICON_SIZE} height={ICON_SIZE} isActive />,
  wns: () => <WnsIcon width={ICON_SIZE} height={ICON_SIZE} isActive />
}

const selectDisabledNameServiceIds = (state: AllControllersMappingType['DomainsController']) =>
  state.disabledNameServiceIds

const NameServiceRowComponent = ({
  id,
  isEnabled,
  setNameServiceEnabled
}: {
  id: NameServiceId
  isEnabled: boolean
  setNameServiceEnabled: (id: NameServiceId, isEnabled: boolean) => void
}) => {
  const onToggle = useCallback(
    (nextIsEnabled: boolean) => setNameServiceEnabled(id, nextIsEnabled),
    [id, setNameServiceEnabled]
  )
  const Icon = NAME_SERVICE_ICONS[id]

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvTy]}>
      <Icon />
      <Text fontSize={15} weight="medium" style={[flexbox.flex1, spacings.mlSm]}>
        {NAME_SERVICE_LABELS[id]}
      </Text>
      <FatToggle
        testID={`name-service-${id}-toggle`}
        isOn={isEnabled}
        onToggle={onToggle}
        trackStyle={spacings.mr0}
      />
    </View>
  )
}

const NameServiceRow = memo(NameServiceRowComponent)

const NameServiceControlOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { targetRef, isHighlighted, endHighlight } = useSettingsSearchTarget('nameServices')
  const { state: disabledNameServiceIds, dispatch: domainsDispatch } = useController(
    'DomainsController',
    selectDisabledNameServiceIds
  )

  const setNameServiceEnabled = useCallback(
    (id: NameServiceId, isEnabled: boolean) => {
      domainsDispatch({
        type: 'method',
        params: { method: 'setNameServiceEnabled', args: [id, isEnabled] }
      })
    },
    [domainsDispatch]
  )

  return (
    <View
      ref={targetRef}
      style={[
        spacings.mbTy,
        spacings.ph,
        spacings.pvSm,
        common.borderRadiusPrimary,
        { backgroundColor: theme.secondaryBackground }
      ]}
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbTy]}>
        {isWeb && <PrivacyItemIconTile type="tag" />}
        <Text fontSize={14} weight="medium" style={isWeb && spacings.mlTy}>
          {t(SETTINGS_ITEMS.nameServices.title)}
        </Text>
      </View>
      <Text fontSize={14} appearance="secondaryText" style={spacings.mbTy}>
        {t(SETTINGS_ITEMS.nameServices.description)}
      </Text>
      {NAME_SERVICE_IDS.map((id) => (
        <NameServiceRow
          key={id}
          id={id}
          isEnabled={!disabledNameServiceIds.includes(id)}
          setNameServiceEnabled={setNameServiceEnabled}
        />
      ))}
      {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
    </View>
  )
}

export default React.memo(NameServiceControlOption)
