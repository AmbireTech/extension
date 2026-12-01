import React, { FC, RefObject, useCallback, useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'

import { ETHEREUM_CHAIN_ID } from '@ambire-common/consts/networks'
import { isValidURL } from '@ambire-common/services/validations'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import HoverablePressable from '@common/components/HoverablePressable'
import Input from '@common/components/Input'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import { getReadableRpcUrl, getRpcType } from '@common/modules/privacy-setup/helpers/rpc'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import { getRpcChainId } from '@common/modules/settings/components/Networks/NetworkForm/helpers'
import spacings from '@common/styles/spacings'
import common, { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const SHEET_STYLE = { maxWidth: 432 }
const RADIO_SIZE = 18

const selectAllNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks

type Props = {
  sheetRef: RefObject<SheetRef | null>
  closeBottomSheet: () => void
  /** The network whose RPC the sheet picks. Nothing renders without it */
  chainId: bigint | null
}

const RpcOption: FC<{
  rpcUrl: string
  label: string
  isSelected: boolean
  isLast: boolean
  isDisabled: boolean
  onSelect: (rpcUrl: string) => void
}> = ({ rpcUrl, label, isSelected, isLast, isDisabled, onSelect }) => {
  const { theme } = useTheme()

  return (
    <HoverablePressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={() => onSelect(rpcUrl)}
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        spacings.pvTy,
        !isLast && { borderBottomWidth: 1, borderBottomColor: theme.secondaryBorder }
      ]}
    >
      <View
        style={[
          flexbox.center,
          spacings.mrTy,
          {
            width: RADIO_SIZE,
            height: RADIO_SIZE,
            borderRadius: RADIO_SIZE / 2,
            borderWidth: 1.5,
            borderColor: isSelected ? theme.primary : theme.secondaryBorder
          }
        ]}
      >
        {isSelected && (
          <View
            style={{
              width: RADIO_SIZE / 2,
              height: RADIO_SIZE / 2,
              borderRadius: RADIO_SIZE / 4,
              backgroundColor: theme.primary
            }}
          />
        )}
      </View>
      <View style={flexbox.flex1}>
        <Text fontSize={14} weight="medium" numberOfLines={1}>
          {label}
        </Text>
        <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
          {getReadableRpcUrl(rpcUrl)}
        </Text>
      </View>
    </HoverablePressable>
  )
}

const MemoizedRpcOption = React.memo(RpcOption)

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

  // Starts from the saved RPCs each time another network is picked
  useEffect(() => {
    setRpcUrls(network?.rpcUrls ?? [])
    setUserRpcUrls(network?.userRpcUrls ?? [])
    setSelectedRpcUrl(network?.selectedRpcUrl ?? '')
    setNewRpcUrl('')
    setNewRpcUrlError('')
    // Only another network resets what the user picked, not an update of the same one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network?.chainId])

  const hasChanges = useMemo(() => {
    if (!network) return false
    if (selectedRpcUrl !== network.selectedRpcUrl) return true

    return rpcUrls.length !== network.rpcUrls.length
  }, [network, rpcUrls.length, selectedRpcUrl])

  const getNewRpcUrlError = useCallback(
    (rpcUrl: string) => {
      if (!rpcUrl.startsWith('http')) return t('The address must start with https:// or http://')
      if (!isValidURL(rpcUrl)) return t('This is not a valid address')
      if (rpcUrls.includes(rpcUrl)) return t('This address is already added')

      return ''
    },
    [rpcUrls, t]
  )

  const handleAddRpcUrl = useCallback(async () => {
    if (!network || isAddingRpcUrl) return

    const rpcUrl = newRpcUrl.trim()
    const error = getNewRpcUrlError(rpcUrl)
    if (error) {
      setNewRpcUrlError(error)
      return
    }

    setIsAddingRpcUrl(true)
    try {
      const rpcChainId = await getRpcChainId(rpcUrl, network.chainId.toString())
      if (rpcChainId !== network.chainId) {
        setNewRpcUrlError(
          t('This address is for another network, not {{name}}', { name: network.name })
        )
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
    } finally {
      setIsAddingRpcUrl(false)
    }
  }, [getNewRpcUrlError, isAddingRpcUrl, network, newRpcUrl, t])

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
              <Text fontSize={18} weight="medium" style={spacings.mlTy}>
                {network.name}
              </Text>
            </View>
          ) : null
        }
      />
    ),
    [closeBottomSheet, network]
  )

  const isAddButtonDisabled = !newRpcUrl.trim() || isAddingRpcUrl
  const canBeDisabled = !!network && network.chainId !== ETHEREUM_CHAIN_ID
  const isRpcSectionDisabled = !!network?.disabled

  return (
    <BottomSheet
      id="network-rpc"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      adjustToContentHeight
      HeaderComponent={headerComponent}
      style={SHEET_STYLE}
    >
      {!!network && (
        <View>
          <Text fontSize={14} appearance="secondaryText" style={spacings.mbLg}>
            {t('Pick the RPC your wallet uses on {{name}}.', { name: network.name })}
          </Text>
          {canBeDisabled && (
            <View
              style={[
                common.borderRadiusPrimary,
                spacings.phSm,
                spacings.pvSm,
                spacings.mbLg,
                { backgroundColor: theme.secondaryBackground }
              ]}
            >
              <Text fontSize={14} weight="medium" style={spacings.mbMi}>
                {network.disabled
                  ? t('{{name}} is disabled', { name: network.name })
                  : t('{{name}} is enabled', { name: network.name })}
              </Text>
              <Text fontSize={12} appearance="secondaryText" style={spacings.mbSm}>
                {network.disabled
                  ? t("The app doesn't connect to it, and its assets don't show in your wallet.")
                  : t(
                      "Disable it to stop the app connecting to it. Its assets won't show in your wallet."
                    )}
              </Text>
              <Button
                type={network.disabled ? 'primary' : 'danger'}
                size="small"
                text={network.disabled ? t('Enable') : t('Disable')}
                onPress={handleToggleDisabled}
                hasBottomSpacing={false}
                style={flexbox.alignSelfStart}
              />
            </View>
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
                <Text fontSize={14} weight="medium" color="#fff">
                  {isAddingRpcUrl ? t('Checking...') : t('Add')}
                </Text>
              }
              buttonProps={{ disabled: isAddButtonDisabled }}
              buttonStyle={{
                ...spacings.phSm,
                // Not opacity, which the input's hover animation sets
                backgroundColor: isAddButtonDisabled
                  ? hexToRgba(String(theme.primary), 0.5)
                  : theme.primary
              }}
              backgroundColor={theme.secondaryBackground}
              onButtonPress={handleAddRpcUrl}
              containerStyle={spacings.mbTy}
              testID="network-rpc-url-input"
            />
            <Text fontSize={12} appearance="secondaryText" style={spacings.mbTy}>
              {t('The selected one is used first.')}
            </Text>
            <View
              style={[
                common.borderRadiusPrimary,
                spacings.phSm,
                spacings.pvMi,
                spacings.mbSm,
                { backgroundColor: theme.secondaryBackground }
              ]}
            >
              {rpcUrls.map((rpcUrl, index) => (
                <MemoizedRpcOption
                  key={rpcUrl}
                  rpcUrl={rpcUrl}
                  label={rpcTypeLabels[getRpcType({ userRpcUrls }, rpcUrl)]}
                  isSelected={rpcUrl === selectedRpcUrl}
                  isLast={index === rpcUrls.length - 1}
                  isDisabled={isRpcSectionDisabled}
                  onSelect={setSelectedRpcUrl}
                />
              ))}
            </View>
            <Text fontSize={12} appearance="secondaryText" style={spacings.mbLg}>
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
