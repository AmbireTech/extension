import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Image, ImageSourcePropType, Pressable, View, ViewStyle } from 'react-native'

import { Network, NetworkFeature } from '@ambire-common/interfaces/network'
import { isMevProtectionSupported } from '@ambire-common/libs/mevProtection/mevProtection'
import { isColibriProviderAvailable } from '@ambire-common/libs/networks/colibri'
import {
  getFeatures,
  getLoadingFeatures,
  isNetworkInfoPending
} from '@ambire-common/libs/networks/networks'
import colibriLogo from '@common/assets/images/colibri-logo.png'
import CopyIcon from '@common/assets/svg/CopyIcon'
import DownArrowIcon from '@common/assets/svg/DownArrowIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import UpArrowIcon from '@common/assets/svg/UpArrowIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import { useIsInsideBottomSheet } from '@common/components/BottomSheet/BottomSheetContext'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import Checkbox from '@common/components/Checkbox'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Input from '@common/components/Input'
import { INPUT_WRAPPER_HEIGHT } from '@common/components/Input/styles'
import NetworkAvailableFeatures from '@common/components/NetworkAvailableFeatures'
import NetworkIcon from '@common/components/NetworkIcon'
import NumberInput from '@common/components/NumberInput'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import ScrollableWithMoreHint from '@common/components/ScrollableWithMoreHint'
import Text from '@common/components/Text'
import Tooltip from '@common/components/Tooltip'
import { isMobile, isWeb } from '@common/config/env'
import useController from '@common/hooks/useController'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { isAmbireRpcUrl } from '@common/modules/privacy-setup/helpers/rpc'
import MevProtectionCard from '@common/modules/settings/components/Networks/MevProtection/MevProtectionCard'
import {
  getAreDefaultsChanged,
  getNetworkFieldError,
  getNetworkFormErrors,
  getRpcChainId,
  getRpcUrlFormatError,
  handleErrors,
  NO_RPC_URL_ERROR,
  RpcUrlFormatError
} from '@common/modules/settings/components/Networks/NetworkForm/helpers'
import { selectIsTokenPricesEnabled } from '@common/selectors/featureFlags'
import { playHaptic } from '@common/services/haptics'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { setStringAsync } from '@common/utils/clipboard'
import { Portal } from '@gorhom/portal'

import getStyles from './styles'

type RpcSelectorItemType = {
  index: number
  url: string
  /** Shown above the address, e.g. who runs the RPC */
  label?: string
  rpcUrlsLength: number
  forceLargeItems?: boolean
  selectedRpcUrl?: string
  shouldShowRemove: boolean
  style?: ViewStyle
  onPress: (url: string) => void
  onRemove?: (url: string) => void
  removeDisabledReason?: string
}

export const RpcSelectorItem = React.memo(
  ({
    index,
    url,
    label,
    rpcUrlsLength,
    forceLargeItems,
    selectedRpcUrl,
    shouldShowRemove,
    style,
    onPress,
    onRemove,
    removeDisabledReason
  }: RpcSelectorItemType) => {
    const { t } = useTranslation()
    const { addToast } = useToast()
    const { styles, theme } = useTheme(getStyles)
    const [hovered, setHovered] = useState(false)
    const [isRemoveHovered, setRemoveHovered] = useState(false)
    const [bindCopyIconAnim, copyIconAnimStyle] = useHover({
      preset: 'opacity'
    })

    const handleCopy = useCallback(async () => {
      try {
        await setStringAsync(url)
        addToast(t('Copied to clipboard!'), { timeout: 2500 })
      } catch (e) {
        addToast(t('Failed to copy to clipboard'), { type: 'error' })
        console.log('Copy failed', e)
      }
    }, [addToast, t, url])

    return (
      <Pressable
        style={[
          styles.selectRpcItem,
          index !== rpcUrlsLength - 1 && styles.selectRpcItemBorder,
          (rpcUrlsLength <= 2 || forceLargeItems) && { minHeight: INPUT_WRAPPER_HEIGHT },
          style,
          hovered && { backgroundColor: theme.secondaryBackground }
        ]}
        onPress={() => {
          if (url === selectedRpcUrl) return
          playHaptic('selection')
          onPress(url)
        }}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
      >
        <View style={[styles.radio]}>
          {(selectedRpcUrl === url || (hovered && !isRemoveHovered)) && (
            <View style={styles.radioSelectedInner} />
          )}
        </View>
        <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
          <View style={flexbox.flex1}>
            {!!label && (
              <Text fontSize={14} weight="medium" numberOfLines={1}>
                {label}
              </Text>
            )}
            <Text
              fontSize={label ? 12 : 14}
              appearance={selectedRpcUrl === url ? 'primaryText' : 'secondaryText'}
              numberOfLines={1}
            >
              {url}
            </Text>
          </View>
          {isWeb && (
            <AnimatedPressable
              onPress={handleCopy}
              style={[spacings.mlMi, copyIconAnimStyle]}
              {...bindCopyIconAnim}
              onHoverIn={() => {
                // Persist hover of the parent to prevent
                // layout shifting
                setHovered(true)
              }}
            >
              <CopyIcon width={16} height={16} />
            </AnimatedPressable>
          )}
        </View>
        {!!shouldShowRemove && (!!hovered || isRemoveHovered) && (
          <Pressable
            style={{
              ...spacings.mlLg,
              opacity: removeDisabledReason ? 0.5 : 1
            }}
            onPress={() => !!onRemove && onRemove(url)}
            onHoverIn={() => {
              setRemoveHovered(true)
            }}
            onHoverOut={() => {
              setRemoveHovered(false)
            }}
            dataSet={
              removeDisabledReason
                ? createGlobalTooltipDataSet({
                    id: 'rpc-remove-disabled-reason',
                    content: removeDisabledReason
                  })
                : undefined
            }
            disabled={!!removeDisabledReason}
          >
            {({ hovered: removeButtonHovered }: any) => (
              <Text
                fontSize={12}
                underline
                color={removeButtonHovered ? theme.errorText : theme.errorDecorative}
              >
                {t('Remove')}
              </Text>
            )}
          </Pressable>
        )}
      </Pressable>
    )
  }
)

RpcSelectorItem.displayName = 'RpcSelector'

// On mobile the RPC URLs list expands/collapses instead of scrolling
const COLLAPSED_RPC_URLS_COUNT = 4
/** Keeps a disabled field at full opacity, as Input dims disabled ones. */
const UNDIMMED_INPUT_WRAPPER_STYLE = { opacity: 1 }

// While the form is checking an RPC URL itself there is no controller info to render yet,
// and `initial` would show the "?" rows instead of spinners.
const RPC_CHECK_IN_PROGRESS_FEATURES: NetworkFeature[] = getLoadingFeatures()

const RPC_URL_FORMAT_ERROR_MESSAGES: Record<RpcUrlFormatError, string> = {
  missingProtocol: 'RPC URLs must include the correct HTTP/HTTPS prefix',
  invalid: 'Invalid RPC URL',
  alreadyAdded: 'RPC URL already added'
}

/** How long a field waits after the last keystroke before it shows its error. */
const FIELD_ERROR_DELAY_MS = 300

const NetworkForm = ({
  selectedChainId = 'add-custom-network',
  onCancel,
  onSaved,
  footerHostName
}: {
  selectedChainId?: bigint | string
  onCancel: () => void
  onSaved: () => void
  /** A PortalHost in the sheet's footer: the buttons render there, always in view */
  footerHostName?: string
}) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  // A sheet's X closes the form, so it has no Cancel there
  const isInSheet = useIsInsideBottomSheet()
  const {
    state: { allNetworks, networkToAddOrUpdate, statuses },
    dispatch: networksDispatch
  } = useController('NetworksController')
  const { state: isTokenPricesEnabled } = useController(
    'FeatureFlagsController',
    selectIsTokenPricesEnabled
  )
  // Which kind of RPC check is running, if any. A 'change' run is about to replace the
  // rendered network info, an 'add' run only validates a URL and leaves it alone.
  const [pendingRpcCheckType, setPendingRpcCheckType] = useState<'add' | 'change' | null>(null)
  // The RPC URL/chain id the controller was last asked about, so the form can tell whether
  // the info it reports belongs to that request or still to the previous one.
  const [requestedNetworkInfo, setRequestedNetworkInfo] = useState<{
    rpcUrl: string
    chainId: string
  } | null>(null)
  // Identifies the newest RPC check. An older one finishing later must not clear the
  // loading state the newest one is still waiting on.
  const rpcCheckRunIdRef = useRef(0)
  // The chain id the form filled in itself, so the `watch` subscription can tell it apart
  // from one the user typed and skip a redundant second check.
  const autoFilledChainIdRef = useRef<string | undefined>(undefined)
  // One pending error timer per field, so typing in one field does not delay another
  const fieldErrorTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const { styles, theme } = useTheme(getStyles)
  const colibriTooltipId = useId()

  const selectedNetwork = useMemo(
    () => allNetworks.find((network) => network.chainId.toString() === selectedChainId.toString()),
    [allNetworks, selectedChainId]
  )
  const isAddingNetwork = selectedChainId === 'add-custom-network'
  const validationContext = useMemo(
    () => ({ isAddingCustomNetwork: isAddingNetwork, networks: allNetworks }),
    [isAddingNetwork, allNetworks]
  )

  const {
    watch,
    setError,
    clearErrors,
    control,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors }
  } = useForm({
    mode: 'onSubmit',
    defaultValues: {
      name: '',
      rpcUrl: '',
      chainId: '',
      nativeAssetSymbol: '',
      nativeAssetName: '',
      explorerUrl: '',
      coingeckoPlatformId: '',
      coingeckoNativeAssetId: '',
      customBundlerUrl: '',
      isColibriEnabled: false
    },
    values: {
      name: selectedNetwork?.name || '',
      rpcUrl: '',
      chainId: Number(selectedNetwork?.chainId) || '',
      nativeAssetSymbol: selectedNetwork?.nativeAssetSymbol || '',
      nativeAssetName: selectedNetwork?.nativeAssetName || '',
      explorerUrl: selectedNetwork?.explorerUrl || '',
      coingeckoPlatformId: (selectedNetwork?.platformId as string) || '',
      coingeckoNativeAssetId: (selectedNetwork?.nativeAssetId as string) || '',
      customBundlerUrl: (selectedNetwork?.customBundlerUrl as string) || '',
      isColibriEnabled: !!selectedNetwork?.isColibriEnabled
    }
  })
  const [rpcUrls, setRpcUrls] = useState(selectedNetwork?.rpcUrls || [])
  // The RPCs the user added, kept apart from the ones that came with the network's config
  const [userRpcUrls, setUserRpcUrls] = useState(selectedNetwork?.userRpcUrls || [])
  const [selectedRpcUrl, setSelectedRpcUrl] = useState(selectedNetwork?.selectedRpcUrl)
  const [showAllRpcUrls, setShowAllRpcUrls] = useState(false)
  const networkFormValues = watch()
  const errorCount = Object.keys(errors).length

  const isSomethingUpdated = useMemo(() => {
    if (selectedRpcUrl !== selectedNetwork?.selectedRpcUrl) return true
    return getAreDefaultsChanged({ ...networkFormValues, rpcUrls }, selectedNetwork)
  }, [networkFormValues, rpcUrls, selectedNetwork, selectedRpcUrl])

  // True until the controller echoes back the request we made. Until then the info it
  // reports still belongs to the previous RPC URL.
  const isAwaitingNetworkInfo = useMemo(() => {
    if (!requestedNetworkInfo) return false

    return (
      networkToAddOrUpdate?.rpcUrl !== requestedNetworkInfo.rpcUrl ||
      networkToAddOrUpdate?.chainId.toString() !== requestedNetworkInfo.chainId
    )
  }, [networkToAddOrUpdate?.chainId, networkToAddOrUpdate?.rpcUrl, requestedNetworkInfo])

  const features = useMemo(() => {
    if (pendingRpcCheckType === 'change' || isAwaitingNetworkInfo)
      return RPC_CHECK_IN_PROGRESS_FEATURES

    return networkToAddOrUpdate?.info
      ? getFeatures(networkToAddOrUpdate?.info, selectedNetwork, isTokenPricesEnabled)
      : errors.chainId
        ? getFeatures(undefined, selectedNetwork, isTokenPricesEnabled)
        : selectedNetwork?.features || getFeatures(undefined, selectedNetwork, isTokenPricesEnabled)
  }, [
    errors.chainId,
    isAwaitingNetworkInfo,
    isTokenPricesEnabled,
    pendingRpcCheckType,
    networkToAddOrUpdate?.info,
    selectedNetwork
  ])
  const isColibriAvailable = useMemo(() => {
    try {
      return (
        !!networkFormValues.chainId && isColibriProviderAvailable(BigInt(networkFormValues.chainId))
      )
    } catch {
      return false
    }
  }, [networkFormValues.chainId])
  const shouldShowColibriSettings = isColibriAvailable
  const colibriTooltipContent = t(
    'Colibri verification will be available soon on mobile and is currently available in the extension only.'
  )
  const colibriTooltipDataSet = useMemo(
    () =>
      createGlobalTooltipDataSet({
        id: `colibri-mobile-disabled-${colibriTooltipId}`,
        content: colibriTooltipContent
      }),
    [colibriTooltipContent, colibriTooltipId]
  )

  const requestNetworkInfo = useCallback(
    (rpcUrl: string, chainId: bigint) => {
      setRequestedNetworkInfo({ rpcUrl, chainId: chainId.toString() })
      networksDispatch({
        type: 'method',
        params: {
          method: 'setNetworkToAddOrUpdate',
          args: [{ rpcUrl, chainId }]
        }
      })
    },
    [networksDispatch]
  )

  const resetNetworkInfo = useCallback(() => {
    setRequestedNetworkInfo(null)
    networksDispatch({
      type: 'method',
      params: {
        method: 'setNetworkToAddOrUpdate',
        args: [null]
      }
    })
  }, [networksDispatch])

  useEffect(() => {
    resetNetworkInfo()
  }, [resetNetworkInfo])

  const validateRpcUrlAndRecalculateFeatures = useCallback(
    async (
      rpcUrl?: string,
      chainId?: string | number,
      type: 'add' | 'change' = 'change'
    ): Promise<boolean> => {
      rpcCheckRunIdRef.current += 1
      const runId = rpcCheckRunIdRef.current
      const isLatestRun = () => runId === rpcCheckRunIdRef.current

      const fail = () => {
        if (isLatestRun()) {
          setPendingRpcCheckType(null)
          // Only on failure, so a successful run replaces the previous info instead of
          // clearing it - clearing it would render as "nothing requested" for a frame.
          if (type === 'change') resetNetworkInfo()
        }

        return false
      }

      const succeed = () => {
        if (isLatestRun()) setPendingRpcCheckType(null)

        return true
      }

      setPendingRpcCheckType(type)

      // On the chain id path no RPC URL is passed, so the already selected one is checked
      const rpcUrlToValidate = rpcUrl || selectedRpcUrl
      if (!rpcUrlToValidate) return fail()
      if (!rpcUrl && !chainId) return fail()

      const rpcUrlFormatError = rpcUrl ? getRpcUrlFormatError(rpcUrl, rpcUrls) : null
      if (rpcUrlFormatError) {
        setError('rpcUrl', {
          type: 'custom-error',
          message: RPC_URL_FORMAT_ERROR_MESSAGES[rpcUrlFormatError]
        })
        return fail()
      }

      let rpcChainId: bigint
      try {
        rpcChainId = await getRpcChainId(rpcUrlToValidate, chainId)
      } catch {
        // An unreachable endpoint is the expected outcome here, not a defect
        setError('rpcUrl', { type: 'custom-error', message: 'Invalid RPC URL' })
        return fail()
      }

      let validatedChainId = chainId
      if (!validatedChainId) {
        validatedChainId = Number(rpcChainId).toString()
        // The `watch` subscription reacts to this write, so mark the value as the form's
        // own to keep it from starting a second check for a chain id nobody typed.
        autoFilledChainIdRef.current = validatedChainId
        setValue('chainId', validatedChainId)
      }

      if (Number(rpcChainId) !== Number(validatedChainId)) {
        setError('rpcUrl', {
          type: 'custom-error',
          message: `RPC chain id ${rpcChainId} does not match ${selectedNetwork?.name} chain id ${validatedChainId}`
        })
        return fail()
      }

      if (
        allNetworks.find((n) => n.chainId === rpcChainId) &&
        selectedChainId === 'add-custom-network'
      ) {
        setError('rpcUrl', {
          type: 'custom-error',
          message: `You already have a network with RPC chain id ${rpcChainId}`
        })
        return fail()
      }

      if (
        type === 'change' &&
        (rpcUrlToValidate !== selectedNetwork?.selectedRpcUrl ||
          Number(validatedChainId) !== Number(selectedNetwork?.chainId))
      ) {
        requestNetworkInfo(rpcUrlToValidate, rpcChainId)
      }

      clearErrors('rpcUrl')
      return succeed()
    },
    [
      selectedRpcUrl,
      rpcUrls,
      requestNetworkInfo,
      resetNetworkInfo,
      setError,
      allNetworks,
      selectedChainId,
      selectedNetwork?.selectedRpcUrl,
      selectedNetwork?.chainId,
      selectedNetwork?.name,
      clearErrors,
      setValue
    ]
  )

  useEffect(() => {
    // We can't just validate using a custom validate rule, because getNetwork is async
    // and resetting the form doesn't wait for the validation to finish so we get an error
    // when resetting the form.
    const subscription = watch(async (value, { name }) => {
      if (!name) return

      clearTimeout(fieldErrorTimersRef.current[name])
      delete fieldErrorTimersRef.current[name]
      clearErrors(name)

      const fieldError = getNetworkFieldError(name, value[name], validationContext)
      if (fieldError) {
        fieldErrorTimersRef.current[name] = setTimeout(() => {
          delete fieldErrorTimersRef.current[name]
          setError(name, { type: 'custom-error', message: fieldError })
        }, FIELD_ERROR_DELAY_MS)
      }

      if (name !== 'chainId') return
      if (String(value.chainId) === autoFilledChainIdRef.current) {
        autoFilledChainIdRef.current = undefined
        return
      }
      if (!value.chainId || fieldError) return

      await validateRpcUrlAndRecalculateFeatures(undefined, value.chainId)
    })

    return () => {
      subscription?.unsubscribe()
    }
  }, [validationContext, validateRpcUrlAndRecalculateFeatures, clearErrors, setError, watch])

  const clearFieldErrorTimers = useCallback(() => {
    Object.values(fieldErrorTimersRef.current).forEach(clearTimeout)
    fieldErrorTimersRef.current = {}
  }, [])

  useEffect(() => clearFieldErrorTimers, [clearFieldErrorTimers])

  useEffect(() => {
    if (statuses.addNetwork === 'SUCCESS') {
      addToast('Network successfully added!')
      !!onSaved && onSaved()
    }
  }, [addToast, onSaved, statuses.addNetwork])

  useEffect(() => {
    if (statuses.updateNetwork === 'SUCCESS') {
      addToast(`${selectedNetwork?.name} settings saved!`)
      !!onSaved && onSaved()
    }
  }, [addToast, onSaved, selectedNetwork?.name, statuses.updateNetwork])

  /**
   * Validates and saves the form. `extraUpdate` is saved together with the form's fields, e.g.
   * the MEV protection URL, which is saved right when it's picked, with any unsaved edits
   */
  const submitNetworkForm = (extraUpdate?: Pick<Network, 'mevProtectionRpcUrl'>) => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleSubmit(async (formFields: any) => {
      // The press can land inside a field's error delay, so validate everything now
      clearFieldErrorTimers()
      const formErrors = getNetworkFormErrors(formFields, rpcUrls.length, validationContext)
      formErrors.forEach(({ fieldName, message }) => {
        setError(fieldName, { type: 'custom-error', message })
      })
      // Scrolls the first invalid field into view
      if (formErrors[0]) setFocus(formErrors[0].fieldName)

      if (formErrors.length || !selectedRpcUrl) return

      const isColibriEnabled = !!networkFormValues.isColibriEnabled && shouldShowColibriSettings

      if (isAddingNetwork) {
        networksDispatch({
          type: 'method',
          params: {
            method: 'addNetwork',
            args: [
              {
                ...networkFormValues,
                name: networkFormValues.name,
                nativeAssetSymbol: networkFormValues.nativeAssetSymbol,
                nativeAssetName: networkFormValues.nativeAssetName,
                explorerUrl: networkFormValues.explorerUrl || undefined,
                rpcUrls,
                // Added by hand, so every RPC of it is the user's
                userRpcUrls: rpcUrls,
                selectedRpcUrl,
                chainId: BigInt(networkFormValues.chainId),
                iconUrls: [],
                customBundlerUrl: networkFormValues.customBundlerUrl,
                isColibriEnabled
              }
            ]
          }
        })
      } else {
        networksDispatch({
          type: 'method',
          params: {
            method: 'updateNetwork',
            args: [
              {
                rpcUrls,
                // The controller drops the ones no longer in `rpcUrls`
                userRpcUrls,
                selectedRpcUrl,
                // An empty string asks the controller to remove the explorer
                explorerUrl: networkFormValues.explorerUrl,
                customBundlerUrl: networkFormValues.customBundlerUrl,
                isColibriEnabled,
                ...extraUpdate
              },
              BigInt(networkFormValues.chainId)
            ]
          }
        })
      }
    })()
  }

  const handleSubmitButtonPress = () => submitNetworkForm()

  // The latest submit, so the MEV protection card gets a stable callback while the form's
  // fields keep changing
  const submitNetworkFormRef = useRef(submitNetworkForm)
  useEffect(() => {
    submitNetworkFormRef.current = submitNetworkForm
  })
  const saveMevProtectionRpcUrl = useCallback((mevProtectionRpcUrl: string | undefined) => {
    // An empty string turns it off. Undefined would be dropped on the way to the controller
    submitNetworkFormRef.current({ mevProtectionRpcUrl: mevProtectionRpcUrl || '' })
  }, [])

  const handleSelectRpcUrl = useCallback(
    (url: string) => {
      if (selectedRpcUrl !== url) {
        setSelectedRpcUrl(url)

        const chainId = watch('chainId')
        if (chainId) requestNetworkInfo(url, BigInt(chainId))
      }
    },
    [selectedRpcUrl, requestNetworkInfo, watch]
  )

  const handleRemoveRpcUrl = useCallback(
    (url: string) => {
      if (rpcUrls.length <= 1) {
        addToast('There must be at least one RPC provider', { type: 'error' })
        return
      }
      const filteredRpcUrls = rpcUrls.filter((u) => u !== url)
      if (url === selectedRpcUrl) {
        if (filteredRpcUrls.length) {
          handleSelectRpcUrl(filteredRpcUrls[0]!)
        }
      }
      setRpcUrls(filteredRpcUrls)
    },
    [rpcUrls, selectedRpcUrl, addToast, handleSelectRpcUrl]
  )

  const handleAddRpcUrl = useCallback(
    async (value: string) => {
      const trimmedVal = value.trim()
      const isValid = await validateRpcUrlAndRecalculateFeatures(
        trimmedVal,
        watch('chainId'),
        'add'
      )
      if (!isValid) return

      setRpcUrls((p) => [trimmedVal, ...p])
      setUserRpcUrls((p) => [trimmedVal, ...p])
      if (!rpcUrls.length) {
        handleSelectRpcUrl(trimmedVal)
      }
    },
    [rpcUrls.length, watch, handleSelectRpcUrl, validateRpcUrlAndRecalculateFeatures]
  )

  const isSaveOrAddButtonDisabled = useMemo(
    () =>
      // Only states the user can see disable the button. Empty fields and a missing
      // RPC URL stay clickable, so the press can show what is missing.
      !!errorCount ||
      !!pendingRpcCheckType ||
      features.some((f) => f.level === 'loading') ||
      // The features stream in one by one and are all resolved before `flagged` is known,
      // so they cannot answer whether the check is over
      (!!requestedNetworkInfo && isNetworkInfoPending(networkToAddOrUpdate?.info)) ||
      !!features.filter((f) => f.id === 'flagged')[0],
    // errorCount must be a dependency in order to re-calculate the value when
    // errors change. Using errors as a dependency doesn't work
    [errorCount, features, pendingRpcCheckType, networkToAddOrUpdate?.info, requestedNetworkInfo]
  )

  const displayedRpcUrls = useMemo(
    () => (isMobile && !showAllRpcUrls ? rpcUrls.slice(0, COLLAPSED_RPC_URLS_COUNT) : rpcUrls),
    [rpcUrls, showAllRpcUrls]
  )

  const rpcUrlsList = useMemo(
    () =>
      rpcUrls.length ? (
        displayedRpcUrls.map((url, i) => {
          let removeDisabledReason: string | undefined

          if (rpcUrls.length === 1) {
            removeDisabledReason = 'There must be at least one RPC provider'
          } else if (url === selectedNetwork?.selectedRpcUrl) {
            removeDisabledReason = 'Cannot remove the selected RPC URL'
          } else if (isAmbireRpcUrl(url)) {
            removeDisabledReason = 'Default RPC URL cannot be removed'
          }

          return (
            <RpcSelectorItem
              key={url}
              index={i}
              url={url}
              selectedRpcUrl={selectedRpcUrl}
              rpcUrlsLength={rpcUrls.length}
              onPress={handleSelectRpcUrl}
              shouldShowRemove
              removeDisabledReason={removeDisabledReason}
              onRemove={handleRemoveRpcUrl}
            />
          )
        })
      ) : (
        <View style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyCenter, spacings.pvLg]}>
          <Text fontSize={14} style={text.center} appearance="secondaryText">
            {t('No RPC URLs added yet')}
          </Text>
        </View>
      ),
    [
      rpcUrls.length,
      displayedRpcUrls,
      selectedNetwork?.selectedRpcUrl,
      selectedRpcUrl,
      handleSelectRpcUrl,
      handleRemoveRpcUrl,
      t
    ]
  )

  const buttons = (
    <View
      style={[
        isWeb && flexbox.alignEnd,
        // In a sheet's footer the footer spaces them from the form
        !footerHostName && !isMobile && spacings.ptXl,
        !!footerHostName && spacings.ptSm
      ]}
    >
      {selectedChainId === 'add-custom-network' ? (
        <Button
          onPress={handleSubmitButtonPress}
          text={t('Add network')}
          disabled={isSaveOrAddButtonDisabled}
          hasBottomSpacing={false}
          size="large"
        />
      ) : (
        <View style={[flexbox.directionRow, isMobile && { columnGap: SPACING_SM }]}>
          {!isInSheet && (
            <Button
              onPress={onCancel}
              text={t('Cancel')}
              type="outline"
              hasBottomSpacing={false}
              style={[
                flexbox.flex1,
                isWeb && spacings.mrSm,
                isWeb && { width: 90 },
                isMobile && { backgroundColor: theme.neutral100 }
              ]}
              size="smaller"
            />
          )}
          <Button
            onPress={handleSubmitButtonPress}
            text={isSomethingUpdated ? t('Save') : t('No changes')}
            disabled={!isSomethingUpdated || isSaveOrAddButtonDisabled}
            style={[isWeb && spacings.mlMi, flexbox.flex1, isWeb && { minWidth: 124 }]}
            hasBottomSpacing={false}
            size="smaller"
          />
        </View>
      )}
    </View>
  )

  const editedNetworkChainId = !isAddingNetwork ? selectedNetwork?.chainId.toString() : undefined
  const renderNetworkNameIcon = useCallback(
    () => (editedNetworkChainId ? <NetworkIcon id={editedNetworkChainId} size={24} /> : null),
    [editedNetworkChainId]
  )

  return (
    <>
      {/* The title sits in the sheet's row with the X */}
      <ModalHeader title={isAddingNetwork ? t('Add custom network') : t('Edit network')} />
      <View
        style={[
          isWeb && spacings.phXl,
          isWeb && spacings.pvXl,
          isWeb && spacings.ptLg,
          flexbox.flex1
        ]}
      >
        {isWeb && (
          <Text fontSize={18} weight="medium" style={spacings.mbMd}>
            {t('Network details')}
          </Text>
        )}
        <View style={[isWeb && flexbox.directionRow, flexbox.flex1]}>
          <View style={flexbox.flex1}>
            {/* The app hides scrollbars, so this shows when more fields are below */}
            <ScrollableWithMoreHint
              backgroundColor={theme.primaryBackground as string}
              hintText={t('More settings')}
              hintTestID="network-form-more-settings"
            >
              <Controller
                control={control}
                render={({ field: { onChange, onBlur, value, ref } }) => (
                  <Input
                    backgroundColor={theme.secondaryBackground}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    // Disabled when editing, but not dimmed, so the network's icon stays clear
                    inputWrapperStyle={UNDIMMED_INPUT_WRAPPER_STYLE}
                    containerStyle={{ ...spacings.mb, ...(isWeb ? spacings.mrMi : {}), flex: 1 }}
                    setInputRef={ref}
                    label={t('Network name')}
                    // The edited network's icon, in its name
                    leftIcon={editedNetworkChainId ? renderNetworkNameIcon : undefined}
                    disabled={selectedChainId !== 'add-custom-network'}
                    error={handleErrors(errors.name)}
                  />
                )}
                name="name"
              />
              <View style={[flexbox.directionRow, flexbox.alignStart]}>
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value, ref } }) => (
                    <Input
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      containerStyle={{ ...spacings.mb, flex: 1 }}
                      setInputRef={ref}
                      label={t('Currency Symbol')}
                      disabled={selectedChainId !== 'add-custom-network'}
                      error={handleErrors(errors.nativeAssetSymbol)}
                    />
                  )}
                  name="nativeAssetSymbol"
                />
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value, ref } }) => (
                    <Input
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      containerStyle={{ ...spacings.mb, ...spacings.mlMi, flex: 1 }}
                      setInputRef={ref}
                      label={t('Currency Name')}
                      disabled={selectedChainId !== 'add-custom-network'}
                      error={handleErrors(errors.nativeAssetName)}
                    />
                  )}
                  name="nativeAssetName"
                />
              </View>

              <Controller
                control={control}
                render={({ field: { onChange, onBlur, value, ref } }) => (
                  <View style={[flexbox.directionRow, flexbox.alignStart]}>
                    <Input
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      containerStyle={{ ...spacings.mb, ...spacings.mrTy, flex: 1 }}
                      setInputRef={ref}
                      label={t('Add RPC URL')}
                      error={handleErrors(errors.rpcUrl)}
                    />
                    <View style={{ paddingTop: 27 }}>
                      <Button
                        text={
                          value.length && !errors.rpcUrl && !!pendingRpcCheckType
                            ? t('Adding...')
                            : t('Add')
                        }
                        type="gray"
                        disabled={
                          !value.length ||
                          (!!errors.rpcUrl && errors.rpcUrl.message !== NO_RPC_URL_ERROR) ||
                          !!pendingRpcCheckType
                        }
                        containerStyle={{ height: INPUT_WRAPPER_HEIGHT }}
                        style={{ height: INPUT_WRAPPER_HEIGHT }}
                        onPress={() => handleAddRpcUrl(value)}
                      />
                    </View>
                  </View>
                )}
                name="rpcUrl"
              />

              <Text appearance="secondaryText" fontSize={14} weight="regular" style={spacings.mbMi}>
                {rpcUrls.length > 1 ? t('Select default RPC URL') : 'Default RPC URL'}
              </Text>
              {isWeb ? (
                <ScrollableWrapper
                  style={[
                    styles.rpcUrlsContainer,
                    // @ts-expect-error the ScrollableWrapper expects ViewStyle
                    // but the below style is legit as well
                    { flex: 'unset', minHeight: rpcUrls.length > 1 ? 80 : 40 }
                  ]}
                  contentContainerStyle={{ flexGrow: 1, paddingBottom: 0 }}
                >
                  {rpcUrlsList}
                </ScrollableWrapper>
              ) : (
                <View style={[styles.rpcUrlsContainer, { maxHeight: undefined }]}>
                  {rpcUrlsList}
                  {rpcUrls.length > COLLAPSED_RPC_URLS_COUNT && (
                    <Pressable
                      style={[
                        spacings.phTy,
                        flexbox.directionRow,
                        flexbox.alignCenter,
                        spacings.pbSm,
                        spacings.ptMi,
                        flexbox.alignSelfCenter
                      ]}
                      onPress={() => setShowAllRpcUrls((p) => !p)}
                    >
                      <Text style={spacings.mrMi} fontSize={12} color={theme.linkText} underline>
                        {!showAllRpcUrls &&
                          t('show {{number}} more', {
                            number: rpcUrls.length - COLLAPSED_RPC_URLS_COUNT
                          })}
                        {!!showAllRpcUrls &&
                          t('hide {{number}} urls', {
                            number: rpcUrls.length - COLLAPSED_RPC_URLS_COUNT
                          })}
                      </Text>
                      {!!showAllRpcUrls && (
                        <UpArrowIcon
                          width={12}
                          height={6}
                          color={theme.linkText}
                          strokeWidth="1.7"
                        />
                      )}
                      {!showAllRpcUrls && (
                        <DownArrowIcon
                          width={12}
                          height={6}
                          color={theme.linkText}
                          strokeWidth="1.7"
                        />
                      )}
                    </Pressable>
                  )}
                </View>
              )}
              {isMobile && (
                <View style={spacings.mbSm}>
                  <NetworkAvailableFeatures
                    chainId={selectedNetwork?.chainId}
                    features={features}
                    title={t('Default RPC available features')}
                  />
                </View>
              )}
              {/* Next to the RPC settings, as it changes where transactions are sent. It saves
                  with the form's other unsaved edits, right when the user picks a service or
                  turns it off */}
              {!isAddingNetwork &&
                !!selectedNetwork &&
                isMevProtectionSupported(selectedNetwork.chainId) && (
                  <MevProtectionCard
                    chainId={selectedNetwork.chainId}
                    networkName={selectedNetwork.name}
                    mevProtectionRpcUrl={selectedNetwork.mevProtectionRpcUrl}
                    isSaving={statuses.updateNetwork !== 'INITIAL'}
                    onSave={saveMevProtectionRpcUrl}
                  />
                )}
              {shouldShowColibriSettings && (
                <Controller
                  control={control}
                  render={({ field: { onChange, value } }) => (
                    <Checkbox
                      value={!!value}
                      style={flexbox.alignCenter}
                      onValueChange={onChange}
                      isDisabled={isMobile}
                    >
                      <Pressable
                        style={[flexbox.directionRow, flexbox.alignCenter]}
                        onPress={() => onChange(!value)}
                        disabled={isMobile}
                      >
                        <Image
                          source={colibriLogo as ImageSourcePropType}
                          style={{ width: 22, height: 22, marginRight: 8 }}
                          resizeMode="contain"
                        />
                        <Text appearance="secondaryText" fontSize={12} shouldScale={false}>
                          {t('Enable Colibri for RPC verification')}
                        </Text>
                        {isMobile && (
                          <View style={spacings.mlMi}>
                            <InfoIcon
                              width={16}
                              height={16}
                              dataSet={colibriTooltipDataSet}
                              accessibilityLabel={colibriTooltipContent}
                            />
                          </View>
                        )}
                      </Pressable>
                    </Checkbox>
                  )}
                  name="isColibriEnabled"
                />
              )}

              <View style={[flexbox.directionRow, flexbox.alignStart]}>
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value, ref } }) => (
                    <NumberInput
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value as any}
                      containerStyle={{ ...(isWeb ? spacings.mrMi : {}), flex: 1 }}
                      setInputRef={ref}
                      label={t('Chain ID')}
                      disabled={selectedChainId !== 'add-custom-network'}
                      error={handleErrors(errors.chainId)}
                    />
                  )}
                  name="chainId"
                />
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value, ref } }) => (
                    <Input
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      containerStyle={{ ...spacings.mlMi, flex: 2 }}
                      setInputRef={ref}
                      label={t('Block Explorer URL (optional)')}
                      error={handleErrors(errors.explorerUrl)}
                    />
                  )}
                  name="explorerUrl"
                />
              </View>
              <View style={[flexbox.directionRow, flexbox.alignStart]}>
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <NumberInput
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value as any}
                      disabled
                      placeholder="Coming soon..."
                      containerStyle={{ ...(isWeb ? spacings.mrMi : {}), flex: 1 }}
                      label={t('Coingecko platform ID')}
                      error={handleErrors(errors.coingeckoPlatformId)}
                    />
                  )}
                  name="coingeckoPlatformId"
                />
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      disabled
                      placeholder="Coming soon..."
                      containerStyle={{ ...spacings.mlMi, flex: 1 }}
                      label={isMobile ? t('Coingecko asset ID') : t('Coingecko native asset ID')}
                      error={handleErrors(errors.coingeckoNativeAssetId)}
                    />
                  )}
                  name="coingeckoNativeAssetId"
                />
              </View>
              <View style={[flexbox.directionRow, flexbox.alignStart]}>
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      backgroundColor={theme.secondaryBackground}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      leftIcon={() => {
                        return (
                          <>
                            <WarningIcon
                              color={theme.warningDecorative}
                              data-tooltip-id="customBundlerId"
                            />
                            <Tooltip
                              id="customBundlerId"
                              content="The custom bundler is an experimental feature. The extension may not work well with it. Proceed with caution"
                            />
                          </>
                        )
                      }}
                      containerStyle={{ ...spacings.mb, ...(isWeb ? spacings.mrMi : {}), flex: 1 }}
                      label={t('Custom bundler url (Experimental)')}
                      error={handleErrors(errors.customBundlerUrl)}
                    />
                  )}
                  name="customBundlerUrl"
                />
              </View>
            </ScrollableWithMoreHint>
          </View>
          <View style={[flexbox.flex1, isWeb && spacings.pl, isWeb && spacings.ml]}>
            {isWeb && (
              <ScrollableWrapper contentContainerStyle={{ flexGrow: 1 }}>
                <View style={flexbox.flex1}>
                  <NetworkAvailableFeatures
                    chainId={selectedNetwork?.chainId}
                    features={features}
                  />
                </View>
              </ScrollableWrapper>
            )}
            {footerHostName ? <Portal hostName={footerHostName}>{buttons}</Portal> : buttons}
          </View>
        </View>
      </View>
    </>
  )
}

export default React.memo(NetworkForm)
