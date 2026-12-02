import React, { useCallback, useMemo, useState } from 'react'
import { View, ViewStyle } from 'react-native'

import { findMevProtectionService } from '@ambire-common/libs/mevProtection/mevProtection'
import ShieldInvisibilityIcon from '@common/assets/svg/ShieldInvisibilityIcon'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import Toggle from '@common/components/Toggle'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import MevProtectionSetupSheet, { MevProtectionSetupStep } from './MevProtectionSetupSheet'
import MevProtectionServiceIcon from './MevProtectionServiceIcon'

/**
 * Only the host is shown, as the rest of a personal URL may carry the user's own settings,
 * e.g. their refund address
 */
const getUrlHost = (url: string): string => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

const ICON_WIDTH = 22
/** The service's icon sits under the shield, so its name lines up with the title */
const SERVICE_ICON_SLOT: ViewStyle = { width: ICON_WIDTH, alignItems: 'center' }
/** The toggle's track keeps room for a label by default, which would push it off the edge */
const TRACK_WITHOUT_LABEL_SPACE: ViewStyle = { marginRight: 0 }

type Props = {
  chainId: bigint
  networkName: string
  /** The saved MEV protection URL of the network, if any */
  mevProtectionRpcUrl?: string
  /** True while the network is being saved */
  isSaving: boolean
  /**
   * Saves the picked URL, or undefined to turn it off, right away. The Edit network form saves
   * it together with its other unsaved edits
   */
  onSave: (mevProtectionRpcUrl: string | undefined) => void
}

/**
 * The "MEV protection" setting of a network. Turning it on walks the user through
 * how MEV protection works and which service to use. It saves right away.
 */
const MevProtectionCard = ({
  chainId,
  networkName,
  mevProtectionRpcUrl,
  isSaving,
  onSave
}: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const [setupStep, setSetupStep] = useState<MevProtectionSetupStep | null>(null)
  const isOn = !!mevProtectionRpcUrl

  const service = useMemo(
    () => (mevProtectionRpcUrl ? findMevProtectionService(mevProtectionRpcUrl) : undefined),
    [mevProtectionRpcUrl]
  )

  const handleToggle = useCallback(
    (nextIsOn: boolean) => {
      // Turning it on only opens the setup. It turns on once a service is picked
      if (nextIsOn) {
        setSetupStep(1)
        return
      }

      onSave(undefined)
    },
    [onSave]
  )

  const handleSetupClosed = useCallback(() => setSetupStep(null), [])
  const openServicePicker = useCallback(() => setSetupStep(2), [])

  return (
    <View
      style={[
        spacings.phSm,
        spacings.pvSm,
        spacings.mb,
        common.borderRadiusPrimary,
        { backgroundColor: theme.secondaryBackground }
      ]}
      testID="mev-protection-card"
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter]}>
        <ShieldInvisibilityIcon
          width={ICON_WIDTH}
          height={25}
          color={isOn ? theme.primaryAccent : theme.secondaryText}
        />
        <View style={[flexbox.flex1, spacings.mlSm, spacings.mrSm]}>
          <Text fontSize={14} weight="medium">
            {t('MEV protection')}
          </Text>
          <Text fontSize={12} appearance="secondaryText">
            {t('Stops bots from jumping ahead of your swaps and giving you a worse price.')}
          </Text>
        </View>
        <Toggle
          isOn={isOn}
          onToggle={handleToggle}
          disabled={isSaving}
          trackStyle={TRACK_WITHOUT_LABEL_SPACE}
          testID="mev-protection-toggle"
        />
      </View>
      {!!mevProtectionRpcUrl && (
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            spacings.mtSm,
            spacings.ptSm,
            { borderTopWidth: 1, borderTopColor: theme.secondaryBorder }
          ]}
        >
          <View style={SERVICE_ICON_SLOT}>
            {!!service && <MevProtectionServiceIcon serviceId={service.id} size={20} />}
          </View>
          <View style={[flexbox.flex1, spacings.mlSm, spacings.mrSm]}>
            <Text fontSize={14} weight="medium">
              {service?.name ?? t('Your own address')}
            </Text>
            <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
              {getUrlHost(mevProtectionRpcUrl)}
            </Text>
          </View>
          <Button
            type="secondary"
            size="small"
            text={t('Change')}
            onPress={openServicePicker}
            disabled={isSaving}
            hasBottomSpacing={false}
            testID="mev-protection-change-button"
          />
        </View>
      )}
      {!!setupStep && (
        <MevProtectionSetupSheet
          chainId={chainId}
          networkName={networkName}
          initialStep={setupStep}
          currentRpcUrl={mevProtectionRpcUrl}
          onConfirm={onSave}
          onClosed={handleSetupClosed}
        />
      )}
    </View>
  )
}

export default React.memo(MevProtectionCard)
