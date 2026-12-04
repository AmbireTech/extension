import React, { useCallback, useMemo, useState } from 'react'
import { View, ViewStyle } from 'react-native'

import { findMevProtectionService } from '@ambire-common/libs/mevProtection/mevProtection'
import Text from '@common/components/Text'
import Toggle from '@common/components/Toggle'
import { useTranslation } from '@common/config/localization'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getMevProtectionUrlHost from './getMevProtectionUrlHost'
import MevProtectionServiceIcon from './MevProtectionServiceIcon'
import MevProtectionSetupSheet from './MevProtectionSetupSheet'
import useSaveMevProtectionRpcUrl from './useSaveMevProtectionRpcUrl'

/** The toggle's track keeps room for a label by default, which would push it off the edge */
const TRACK_WITHOUT_LABEL_SPACE: ViewStyle = { marginRight: 0 }

type Props = {
  chainId: bigint
  networkName: string
  /** The saved MEV protection URL of the network, if any */
  mevProtectionRpcUrl?: string
  fontSize?: number
}

/**
 * Turns MEV protection of a network on or off, and saves it right away. Turning it on opens
 * the setup, which explains it and lets the user pick the service; it turns on once one is
 * picked.
 */
const MevProtectionToggle = ({
  chainId,
  networkName,
  mevProtectionRpcUrl,
  fontSize = 14
}: Props) => {
  const { t } = useTranslation()
  const [isSetupOpen, setIsSetupOpen] = useState(false)
  const { saveMevProtectionRpcUrl, isSaving } = useSaveMevProtectionRpcUrl(chainId)
  const isOn = !!mevProtectionRpcUrl

  const service = useMemo(
    () => (mevProtectionRpcUrl ? findMevProtectionService(mevProtectionRpcUrl) : undefined),
    [mevProtectionRpcUrl]
  )

  const statusLabel = useMemo(() => {
    if (!mevProtectionRpcUrl) return t('Off')
    if (service) return service.name

    // An address of an unknown service is shown by its host, as there's no name to show
    return getMevProtectionUrlHost(mevProtectionRpcUrl)
  }, [mevProtectionRpcUrl, service, t])

  const handleToggle = useCallback(
    (nextIsOn: boolean) => {
      if (nextIsOn) {
        setIsSetupOpen(true)
        return
      }

      saveMevProtectionRpcUrl(undefined)
    },
    [saveMevProtectionRpcUrl]
  )

  const handleSetupClosed = useCallback(() => setIsSetupOpen(false), [])

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, { flexShrink: 1 }]}>
      {!!service && (
        <View style={spacings.mrTy}>
          <MevProtectionServiceIcon serviceId={service.id} size={fontSize + 2} />
        </View>
      )}
      <Text
        fontSize={fontSize}
        appearance="secondaryText"
        weight="medium"
        numberOfLines={1}
        // A long host is cut short instead of pushing the toggle out of the row
        style={[spacings.mrSm, { flexShrink: 1 }]}
      >
        {statusLabel}
      </Text>
      <Toggle
        isOn={isOn}
        onToggle={handleToggle}
        disabled={isSaving}
        trackStyle={TRACK_WITHOUT_LABEL_SPACE}
        testID="mev-protection-details-toggle"
      />
      {isSetupOpen && (
        <MevProtectionSetupSheet
          chainId={chainId}
          networkName={networkName}
          initialStep={1}
          currentRpcUrl={mevProtectionRpcUrl}
          onConfirm={saveMevProtectionRpcUrl}
          onClosed={handleSetupClosed}
        />
      )}
    </View>
  )
}

export default React.memo(MevProtectionToggle)
