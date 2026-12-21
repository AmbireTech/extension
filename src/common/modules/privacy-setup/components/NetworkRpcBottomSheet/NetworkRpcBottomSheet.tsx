import React, { FC, RefObject, useCallback, useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'

import { ETHEREUM_CHAIN_ID } from '@ambire-common/consts/networks'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Input from '@common/components/Input'
import ItemPanel from '@common/components/ItemPanel'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import { PRIVACY_SHEET_STYLE } from '@common/modules/privacy-setup/constants'
import { getRpcType } from '@common/modules/privacy-setup/helpers/rpc'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import { RpcSelectorItem } from '@common/modules/settings/components/Networks/NetworkForm/NetworkForm'
import {
  getRpcChainId,
  getRpcUrlFormatError
} from '@common/modules/settings/components/Networks/NetworkForm/helpers'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectAllNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks

type Props = {
  sheetRef: RefObject<SheetRef | null>
  closeBottomSheet: () => void
  /** The network whose RPC the sheet picks. Nothing renders without it */
  chainId: bigint | null
}

/**
 * Picks the RPC the wallet uses on a network, adds a new one, and turns the network on or off.
 * Ethereum can't be turned off, as max privacy keeps it on.
 */
const NetworkRpcBottomSheet: FC<Props> = ({ sheetRef, closeBottomSheet, chainId }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: allNetworks, dispatch: networksDispatch } = useController(
    'NetworksController',
    selectAllNetworks
  )

  const network = useMemo(
    () => (chainId === null ? undefined : allNetworks.find((n) => n.chainId === chainId)),
    [allNetworks, chainId]
  )

  const rpcTypeLabels = useRpcTypeLabels()
  const [rpcUrls, setRpcUrls] = useState<string[]>([])
  // With the ones added in the sheet, which count as the user's before they are saved
  const [userRpcUrls, setUserRpcUrls] = useState<string[]>([])
  const [selectedRpcUrl, setSelectedRpcUrl] = useState('')
  const [newRpcUrl, setNewRpcUrl] = useState('')
  const [newRpcUrlError, setNewRpcUrlError] = useState('')
  const [isAddingRpcUrl, setIsAddingRpcUrl] = useState(false)

  const resetToSavedRpcUrls = useCallback(() => {
    setRpcUrls(network?.rpcUrls ?? [])
    setUserRpcUrls(network?.userRpcUrls ?? [])
    setSelectedRpcUrl(network?.selectedRpcUrl ?? '')
    setNewRpcUrl('')
    setNewRpcUrlError('')
  }, [network])

  // Starts from the saved RPCs each time another network is picked
  useEffect(() => {
    resetToSavedRpcUrls()
    // Only another network resets what the user picked, not an update of the same one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network?.chainId])

  const hasChanges = useMemo(() => {
    if (!network) return false
    if (selectedRpcUrl !== network.selectedRpcUrl) return true

    return rpcUrls.length !== network.rpcUrls.length
  }, [network, rpcUrls.length, selectedRpcUrl])

  const rpcUrlFormatErrorMessages = useMemo(
    () => ({
      missingProtocol: t('The address must start with https:// or http://'),
      invalid: t('This is not a valid address'),
      alreadyAdded: t('This address is already added')
    }),
    [t]
  )

  const handleAddRpcUrl = useCallback(async () => {
    if (!network || isAddingRpcUrl) return

    const rpcUrl = newRpcUrl.trim()
    const formatError = getRpcUrlFormatError(rpcUrl, rpcUrls)
    if (formatError) {
      setNewRpcUrlError(rpcUrlFormatErrorMessages[formatError])
      playHaptic('error')
      return
    }

    setIsAddingRpcUrl(true)
    try {
      const rpcChainId = await getRpcChainId(rpcUrl, network.chainId.toString())
      if (rpcChainId !== network.chainId) {
        setNewRpcUrlError(
          t('This address is for another network, not {{name}}', { name: network.name })
        )
        playHaptic('error')
        return
      }

      setRpcUrls((prevRpcUrls) => [rpcUrl, ...prevRpcUrls])
      setUserRpcUrls((prevUserRpcUrls) => [rpcUrl, ...prevUserRpcUrls])
      setSelectedRpcUrl(rpcUrl)
      setNewRpcUrl('')
      setNewRpcUrlError('')
    } catch {
      // An unreachable address is the expected outcome here, not a defect
      setNewRpcUrlError(t("Couldn't connect to this address. Check it and try again."))
      playHaptic('error')
    } finally {
      setIsAddingRpcUrl(false)
    }
  }, [isAddingRpcUrl, network, newRpcUrl, rpcUrlFormatErrorMessages, rpcUrls, t])

  const handleNewRpcUrlChange = useCallback((text: string) => {
    setNewRpcUrl(text)
    setNewRpcUrlError('')
  }, [])

  // The controller checks the RPC, and shows why when it can't be used
  const handleSave = useCallback(() => {
    if (!network || !hasChanges) return

    networksDispatch({
      type: 'method',
      params: {
        method: 'updateNetwork',
        args: [{ rpcUrls, selectedRpcUrl, userRpcUrls }, network.chainId]
      }
    })
    closeBottomSheet()
  }, [
    closeBottomSheet,
    hasChanges,
    network,
    networksDispatch,
    rpcUrls,
    selectedRpcUrl,
    userRpcUrls
  ])

  const handleToggleDisabled = useCallback(() => {
    if (!network) return

    networksDispatch({
      type: 'method',
      params: { method: 'updateNetwork', args: [{ disabled: !network.disabled }, network.chainId] }
    })
  }, [network, networksDispatch])

  const headerComponent = useMemo(
    () => (
      <ModalHeader
        handleClose={closeBottomSheet}
        title={
          network ? (
            <View style={[flexbox.directionRow, flexbox.alignCenter]}>
              <NetworkIcon id={network.chainId.toString()} name={network.name} size={24} />
              <Text fontSize={18} weight="medium" style={spacings.mlSm}>
                {network.name}
              </Text>
            </View>
          ) : null
        }
      />
    ),
    [closeBottomSheet, network]
  )

  const toggleCopy = useMemo(() => {
    if (!network) return null
    if (network.disabled)
      return {
        title: t('{{name}} is disabled', { name: network.name }),
        description: t("The app doesn't connect to it, and its assets don't show in your wallet."),
        buttonText: t('Enable')
      }

    return {
      title: t('{{name}} is enabled', { name: network.name }),
      description: t(
        "Disable it to stop the app connecting to it. Its assets won't show in your wallet."
      ),
      buttonText: t('Disable')
    }
  }, [network, t])

  const isAddButtonDisabled = !newRpcUrl.trim() || isAddingRpcUrl
  const isRpcSectionDisabled = !!network?.disabled

  return (
    <BottomSheet
      id="network-rpc"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      // Drops what wasn't saved the last time it was open, and picks up what was
      onOpen={resetToSavedRpcUrls}
      adjustToContentHeight
      HeaderComponent={headerComponent}
      style={PRIVACY_SHEET_STYLE}
    >
      {!!network && (
        <View>
          <Text fontSize={14} appearance="secondaryText" style={spacings.mbLg}>
            {t('Pick the RPC your wallet uses on {{name}}.', { name: network.name })}
          </Text>
          {network.chainId !== ETHEREUM_CHAIN_ID && !!toggleCopy && (
            <ItemPanel style={{ ...spacings.mbLg, backgroundColor: theme.secondaryBackground }}>
              <Text fontSize={14} weight="medium" style={spacings.mbMi}>
                {toggleCopy.title}
              </Text>
              <Text fontSize={12} appearance="secondaryText" style={spacings.mbSm}>
                {toggleCopy.description}
              </Text>
              <Button
                type={network.disabled ? 'primary' : 'danger'}
                size="small"
                text={toggleCopy.buttonText}
                onPress={handleToggleDisabled}
                hasBottomSpacing={false}
                style={flexbox.alignSelfStart}
              />
            </ItemPanel>
          )}
          <View
            style={isRpcSectionDisabled && { opacity: 0.5 }}
            pointerEvents={isRpcSectionDisabled ? 'none' : 'auto'}
          >
            <Text fontSize={14} weight="medium" style={spacings.mbTy}>
              {t('RPC addresses')}
            </Text>
            <Input
              value={newRpcUrl}
              onChangeText={handleNewRpcUrlChange}
              onSubmitEditing={handleAddRpcUrl}
              placeholder="https://"
              autoCapitalize="none"
              autoCorrect={false}
              disabled={isRpcSectionDisabled}
              error={newRpcUrlError}
              button={
                <Text fontSize={14} weight="medium" color={theme.onAccent}>
                  {isAddingRpcUrl ? t('Checking...') : t('Add')}
                </Text>
              }
              buttonProps={{ disabled: isAddButtonDisabled, testID: 'network-rpc-add-btn' }}
              buttonStyle={{
                ...spacings.phSm,
                // Not opacity, which the input's hover animation sets
                backgroundColor: isAddButtonDisabled
                  ? hexToRgba(String(theme.primaryAccent), 0.5)
                  : theme.primaryAccent
              }}
              onButtonPress={handleAddRpcUrl}
              containerStyle={spacings.mbTy}
              testID="network-rpc-url-input"
            />
            <Text fontSize={12} appearance="secondaryText" style={[spacings.ph, spacings.mbTy]}>
              {t('The selected one is used first.')}
            </Text>
            {/* The rows pad themselves, 16 on the sides and 12 above and below */}
            <ItemPanel
              style={{
                ...spacings.ph0,
                ...spacings.pv0,
                ...spacings.mbSm,
                overflow: 'hidden',
                // A card inside the sheet, so grey rather than the page's white
                backgroundColor: theme.secondaryBackground
              }}
            >
              {rpcUrls.map((rpcUrl, index) => (
                <RpcSelectorItem
                  key={rpcUrl}
                  index={index}
                  url={rpcUrl}
                  label={rpcTypeLabels[getRpcType({ userRpcUrls }, rpcUrl)]}
                  rpcUrlsLength={rpcUrls.length}
                  forceLargeItems
                  selectedRpcUrl={selectedRpcUrl}
                  shouldShowRemove={false}
                  onPress={setSelectedRpcUrl}
                />
              ))}
            </ItemPanel>
            <Text fontSize={12} appearance="secondaryText" style={[spacings.ph, spacings.mbLg]}>
              {t(
                'Whoever runs the selected RPC sees your IP address, your accounts, balances and the transactions you send on {{name}}.',
                { name: network.name }
              )}
            </Text>
            <Button
              type="primary"
              text={t('Save')}
              onPress={handleSave}
              disabled={!hasChanges || isRpcSectionDisabled}
              hasBottomSpacing={false}
              testID="network-rpc-save-btn"
            />
          </View>
        </View>
      )}
    </BottomSheet>
  )
}

export default React.memo(NetworkRpcBottomSheet)
