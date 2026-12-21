import { formatUnits } from 'ethers'
import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import {
  EstimationFailureKind,
  EstimationStatus
} from '@ambire-common/controllers/estimation/types'
import { getFeeSpeedIdentifier } from '@ambire-common/controllers/signAccountOp/helper'
import { FeeSpeed, SigningStatus, SpeedCalc } from '@ambire-common/interfaces/signAccountOp'
import { isSmartAccount } from '@ambire-common/libs/account/account'
import { isCancelAccountOp } from '@ambire-common/libs/accountOp/cancel'
import { findPendingAccountOpById } from '@ambire-common/libs/accountOp/earlierPendingAccountOp'
import { getReplacementAccountOp } from '@ambire-common/libs/accountOp/replacement'
import { FeePaymentOption } from '@ambire-common/libs/estimate/interfaces'
import { getMinReplacementFees } from '@ambire-common/libs/gasPrice/speedUp'
import { ZERO_ADDRESS } from '@ambire-common/services/socket/constants'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import AssetIcon from '@common/assets/svg/AssetIcon'
import ChevronDownIcon from '@common/assets/svg/ChevronDownIcon'
import EditPenIcon from '@common/assets/svg/EditPenIcon'
import FeeIcon from '@common/assets/svg/FeeIcon'
import GaugeIcon from '@common/assets/svg/GaugeIcon'
import LinkIcon from '@common/assets/svg/LinkIcon'
import MultiKeysIcon from '@common/assets/svg/MultiKeysIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import ChevronUpIcon from '@common/assets/svg/ChevronUpIcon'
import EyeIcon from '@common/assets/svg/EyeIcon'
import Alert from '@common/components/Alert'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import HoverablePressable from '@common/components/HoverablePressable'
import IconButton from '@common/components/IconButton'
import Select, { SectionedSelect } from '@common/components/Select'
import { RenderSelectedOptionParams, SelectValue } from '@common/components/Select/types'
import Text from '@common/components/Text'
import TitleAndIcon from '@common/components/TitleAndIcon'
import { isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useCallSignAccountOpMethod, {
  getSignAccountOpType
} from '@common/hooks/useCallSignAccountOpMethod'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import BundlerWarning from '@common/modules/sign-account-op/components/Estimation/components/bundlerWarning'
import CustomGasPrice from '@common/modules/sign-account-op/components/Estimation/components/CustomGasPrice'
import DefaultFeeSelector from '@common/modules/sign-account-op/components/Estimation/components/DefaultFeeSelector'
import EstimationSkeleton from '@common/modules/sign-account-op/components/Estimation/components/EstimationSkeleton'
import ExtremeGasFeeWarning from '@common/modules/sign-account-op/components/Estimation/components/ExtremeGasFeeWarning'
import PayOption from '@common/modules/sign-account-op/components/Estimation/components/PayOption'
import ServiceFee from '@common/modules/sign-account-op/components/Estimation/components/ServiceFee'
import SpeedUpFeeComparison from '@common/modules/sign-account-op/components/Estimation/components/SpeedUpFeeComparison'
import Sponsored from '@common/modules/sign-account-op/components/Estimation/components/Sponsored'
import spacings from '@common/styles/spacings'
import { DISABLED_OPACITY, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import { NO_FEE_OPTIONS } from './consts'
import { getFeeOptionValue, groupSafeFeeOptions, mapFeeOptions, sortFeeOptions } from './helpers'
import { DispatchUpdate, Props } from './types'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const FEE_SECTION_LIST_MENU_HEADER_HEIGHT = 34
// The "Network fee" row is as tall as its speed pill and gear, so the footer's top padding is
// the same as its side padding
const FEE_HEADER_BUTTON_SIZE = 36
// The web menu opens under the speed select, but needs extra room for "Medium <$0.01"
const FEE_SPEED_MENU_EXTRA_WIDTH = 100

export const SPEED_TEST_IDS = {
  slow: 'option-slow',
  medium: 'option-medium',
  fast: 'option-fast',
  ape: 'option-ape',
  custom: 'option-custom'
}

// Not a real fee speed. Marks the speed select while custom gas prices are in use
const CUSTOM_FEE_SPEED_VALUE = 'custom'

const getFeeSpeedLabelText = (speed: SpeedCalc) =>
  speed.type.charAt(0).toUpperCase() + speed.type.slice(1)

const FeeSpeedLabel = ({
  speed,
  isFeeTokenPriceUnavailable,
  payValue
}: {
  speed: SpeedCalc
  isFeeTokenPriceUnavailable: boolean
  payValue?: SelectValue
}) => {
  const { t } = useTranslation()
  const { isCompactLayout } = useCompactLayout()

  return (
    <View
      style={[
        flexbox.flex1,
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifySpaceBetween
      ]}
      testID={SPEED_TEST_IDS[speed.type]}
    >
      {/* Matches the selected value's size where the select is boxed (mobile, narrow web) */}
      <Text fontSize={isCompactLayout ? 14 : 12} style={spacings.mrMi}>
        {t(getFeeSpeedLabelText(speed))}
      </Text>
      <Text
        fontSize={!isFeeTokenPriceUnavailable ? 14 : 12}
        style={spacings.mlMi}
        numberOfLines={1}
        weight={!isFeeTokenPriceUnavailable ? 'regular' : 'medium'}
        appearance="secondaryText"
      >
        {!isFeeTokenPriceUnavailable
          ? formatDecimals(Number(speed.amountUsd), 'value')
          : `${formatDecimals(Number(speed.amountFormatted), 'precise')} ${payValue?.token.symbol}`}
      </Text>
    </View>
  )
}

const selectBroadcastedButNotConfirmed = (state: AllControllersMappingType['ActivityController']) =>
  state.broadcastedButNotConfirmed
const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const Estimation = ({
  signAccountOpState,
  disabled,
  hasEstimation,
  isSponsored,
  sponsor,
  updateType,
  slowRequest,
  bundlerNonceDiscrepancy,
  serviceFee,
  isOneClick,
  isViewOnly
}: Props) => {
  const { state } = useController('AddressBookController')
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: broadcastedButNotConfirmed } = useController(
    'ActivityController',
    selectBroadcastedButNotConfirmed
  )
  const { t } = useTranslation()
  const { theme } = useTheme()
  const feeSelectStyle = useMemo(
    () => ({ backgroundColor: theme.fill, borderColor: 'transparent' }),
    [theme.fill]
  )
  const {
    ref: customGasPriceSheetRef,
    open: openCustomGasPriceSheet,
    close: closeCustomGasPriceSheet
  } = useSheetRef()

  // The estimation failed for a reason that may resolve on its own and there is
  // no previous result to fall back on, so it keeps asking in the background
  const isRetryingEstimation =
    !hasEstimation && signAccountOpState?.estimation.failureKind === EstimationFailureKind.Retriable

  const feeTokenPriceUnavailableWarning = useMemo(() => {
    return signAccountOpState?.warnings.find((warning) => warning.id === 'feeTokenPriceUnavailable')
  }, [signAccountOpState?.warnings])

  // A Safe whose only default would link a new account to it is left without a payer
  const isSafeFeePayerChoiceRequired = !!signAccountOpState?.isSafeFeePayerChoiceRequired

  const payOptionsPaidByUsOrGasTank = useMemo(() => {
    if (!signAccountOpState?.estimation.availableFeeOptions.length || !hasEstimation) return []

    return signAccountOpState.estimation.availableFeeOptions
      .filter((feeOption) => feeOption.paidBy === signAccountOpState.accountOp.accountAddr)
      .sort((a: FeePaymentOption, b: FeePaymentOption) => sortFeeOptions(a, b, signAccountOpState))
      .map((feeOption) =>
        mapFeeOptions(feeOption, signAccountOpState, state.contacts, !!isViewOnly)
      )
  }, [hasEstimation, signAccountOpState, state.contacts, isViewOnly])

  const payOptionsPaidByEOA = useMemo(() => {
    if (!signAccountOpState?.estimation.availableFeeOptions.length || !hasEstimation) return []

    return signAccountOpState.estimation.availableFeeOptions
      .filter((feeOption) => feeOption.paidBy !== signAccountOpState.accountOp.accountAddr)
      .sort((a: FeePaymentOption, b: FeePaymentOption) => sortFeeOptions(a, b, signAccountOpState))
      .map((feeOption) =>
        mapFeeOptions(feeOption, signAccountOpState, state.contacts, !!isViewOnly)
      )
  }, [hasEstimation, signAccountOpState, state.contacts, isViewOnly])

  const controllerSelectedFeeOption = signAccountOpState?.selectedOption
    ? getFeeOptionValue(signAccountOpState.selectedOption)
    : null
  const [selectedFeeOptionOverride, setSelectedFeeOptionOverride] = useState<{
    value: SelectValue['value']
    controllerSelectedFeeOption: SelectValue['value'] | null
  } | null>(null)
  const selectedFeeOption =
    selectedFeeOptionOverride?.controllerSelectedFeeOption === controllerSelectedFeeOption
      ? selectedFeeOptionOverride.value
      : controllerSelectedFeeOption
  const selectedFeeSpeed = signAccountOpState?.selectedFeeSpeed
  const [isEnableErc4337PromptDismissed, setIsEnableErc4337PromptDismissed] = useState(false)
  // What was selected right before the user's first change on this screen. Going
  // back to it means no different default is being proposed anymore, and null
  // means the user hasn't touched the field at all
  const [baselineFeeOption, setBaselineFeeOption] = useState<SelectValue['value'] | null>(null)

  const callSignAccountOpMethod = useCallSignAccountOpMethod(getSignAccountOpType(updateType))

  const dispatchUpdate = useCallback<DispatchUpdate>(
    (update) => {
      callSignAccountOpMethod('update', [update])
    },
    [callSignAccountOpMethod]
  )

  const enableErc4337AndReestimate = useCallback(() => {
    callSignAccountOpMethod('enableErc4337AndReestimate', [])
  }, [callSignAccountOpMethod])

  const dismissEnableErc4337Prompt = useCallback(() => {
    setIsEnableErc4337PromptDismissed(true)
  }, [])

  const setFeeOption = useCallback(
    (localPayValue: any) => {
      if (!selectedFeeSpeed || localPayValue.value === selectedFeeOption) return
      setBaselineFeeOption((prev) => prev ?? selectedFeeOption)
      setSelectedFeeOptionOverride({
        value: localPayValue.value,
        controllerSelectedFeeOption
      })

      dispatchUpdate({
        feeToken: localPayValue.token,
        paidBy: localPayValue.paidBy,
        speed: localPayValue.speedCoverage.includes(selectedFeeSpeed)
          ? selectedFeeSpeed
          : FeeSpeed.Fast
      })
    },
    [controllerSelectedFeeOption, dispatchUpdate, selectedFeeOption, selectedFeeSpeed]
  )

  const payValue = useMemo(() => {
    const result =
      payOptionsPaidByUsOrGasTank.find(({ value }) => value === selectedFeeOption) ||
      payOptionsPaidByEOA.find(({ value }) => value === selectedFeeOption)

    // If result becomes undefined because of a recalculation to availableFeeOptions,
    // use the first available option from whatever is available.
    if (result === undefined && selectedFeeOption) {
      const firstOption = payOptionsPaidByUsOrGasTank[0] || payOptionsPaidByEOA[0]
      if (!firstOption) return undefined

      return firstOption
    }

    return result
  }, [payOptionsPaidByUsOrGasTank, payOptionsPaidByEOA, selectedFeeOption])

  const fallbackDispatchKeyRef = useRef<string | null>(null)
  useEffect(() => {
    if (!payValue || !selectedFeeOption || payValue.value === selectedFeeOption) {
      fallbackDispatchKeyRef.current = null
      return
    }

    const dispatchKey = `${selectedFeeOption}-${payValue.value}`
    if (fallbackDispatchKeyRef.current === dispatchKey || !selectedFeeSpeed) return

    fallbackDispatchKeyRef.current = dispatchKey

    dispatchUpdate({
      feeToken: payValue.token,
      paidBy: payValue.paidBy,
      speed: payValue.speedCoverage.includes(selectedFeeSpeed) ? selectedFeeSpeed : FeeSpeed.Fast
    })
  }, [dispatchUpdate, payValue, selectedFeeOption, selectedFeeSpeed])

  const selectedOption = signAccountOpState?.selectedOption
  const selectedOptionIdentifier =
    selectedOption && signAccountOpState
      ? getFeeSpeedIdentifier(selectedOption, signAccountOpState.accountOp.accountAddr)
      : null

  const feeSpeeds = useMemo(() => {
    if (!selectedOptionIdentifier) return []

    // The fallback array covers a corner case, that I could not reproduce,
    // but theoretically is possible - fan speed with this identifier to be missing
    return signAccountOpState?.feeSpeeds[selectedOptionIdentifier] || []
  }, [signAccountOpState?.feeSpeeds, selectedOptionIdentifier])

  // What each speed costs at the network gas prices, also while custom gas is set. The speed menu
  // shows them, as picking a speed drops the custom gas, and the custom fee warnings compare with them
  const networkFeeSpeeds = useMemo(() => {
    if (!selectedOptionIdentifier) return []

    return signAccountOpState?.networkFeeSpeeds[selectedOptionIdentifier] || []
  }, [signAccountOpState?.networkFeeSpeeds, selectedOptionIdentifier])

  // The speeds show the fee in the token instead of USD when it has no price. The warning says so
  // with token prices on; with them off (prices read from the network) it's left out, so a speed
  // without a USD amount tells it then
  const isFeeTokenPriceUnavailable = useMemo(
    () => !!feeTokenPriceUnavailableWarning || networkFeeSpeeds.some((speed) => !speed.amountUsd),
    [feeTokenPriceUnavailableWarning, networkFeeSpeeds]
  )

  const isGaslessTransaction = useMemo(() => {
    return (
      feeSpeeds.every((speed) => !speed.amount) &&
      !signAccountOpState?.estimation.error &&
      !signAccountOpState?.errors.length &&
      !!feeSpeeds.length
    )
  }, [feeSpeeds, signAccountOpState?.errors.length, signAccountOpState?.estimation.error])

  const shouldShowEnableErc4337Prompt = useMemo(() => {
    if (isEnableErc4337PromptDismissed || !signAccountOpState?.canEnableErc4337 || !hasEstimation)
      return false

    const hasNoFeeOptions = !payOptionsPaidByUsOrGasTank.length && !payOptionsPaidByEOA.length
    // With no payer picked yet there are no speeds, which doesn't mean the payers can't cover it
    const selectedOptionCannotCoverFee =
      !isSafeFeePayerChoiceRequired &&
      (!feeSpeeds.length || feeSpeeds.every((speed) => speed.disabled))

    return hasNoFeeOptions || selectedOptionCannotCoverFee
  }, [
    feeSpeeds,
    hasEstimation,
    isSafeFeePayerChoiceRequired,
    payOptionsPaidByEOA.length,
    payOptionsPaidByUsOrGasTank.length,
    isEnableErc4337PromptDismissed,
    signAccountOpState?.canEnableErc4337
  ])

  const enableErc4337Prompt = useMemo(() => {
    if (!shouldShowEnableErc4337Prompt) return null

    return (
      <Alert
        type="info"
        title={t('More fee payment options are available')}
        text={t(
          'Enable ERC-4337 to use smart account gas estimation, gas tank, sponsored gas, and token fee payments for this transaction.'
        )}
        style={spacings.mbSm}
        buttonProps={{
          text: t('Enable'),
          onPress: enableErc4337AndReestimate
        }}
        onClose={dismissEnableErc4337Prompt}
      />
    )
  }, [dismissEnableErc4337Prompt, enableErc4337AndReestimate, shouldShowEnableErc4337Prompt, t])

  const feeSpeedOptions = useMemo(() => {
    return networkFeeSpeeds.map((speed) => ({
      label: (
        <FeeSpeedLabel
          speed={speed}
          isFeeTokenPriceUnavailable={isFeeTokenPriceUnavailable}
          payValue={payValue}
        />
      ),
      value: speed.type,
      speed,
      disabled: speed.disabled
    }))
  }, [networkFeeSpeeds, isFeeTokenPriceUnavailable, payValue])

  const selectedFee = useMemo(
    () =>
      feeSpeedOptions.find(({ value }) => value === signAccountOpState?.selectedFeeSpeed) ||
      feeSpeedOptions[0] ||
      null,
    [feeSpeedOptions, signAccountOpState?.selectedFeeSpeed]
  )

  const onFeeSelect = useCallback(
    ({ value }: { value: string }) => {
      if (!Object.values(FeeSpeed).includes(value as FeeSpeed)) {
        console.error('Invalid fee speed')
        return
      }

      // Picking a speed replaces the custom gas the user has set
      dispatchUpdate({
        speed: value as FeeSpeed,
        shouldPersistSpeed: true,
        shouldResetCustomGas: true
      })
    },
    [dispatchUpdate]
  )

  const customFeeSpeedOption = useMemo(
    () => ({ value: CUSTOM_FEE_SPEED_VALUE, label: t('Custom') }),
    [t]
  )

  const resetCustomGas = useCallback(
    () => dispatchUpdate({ shouldResetCustomGas: true }),
    [dispatchUpdate]
  )

  const network = useMemo(() => {
    return networks.find((n) => n.chainId === signAccountOpState?.accountOp.chainId)
  }, [networks, signAccountOpState?.accountOp.chainId])

  const safeFeePayerLinks = signAccountOpState?.safeFeePayerLinks
  const safeFeeOptionGroups = useMemo(
    () => (safeFeePayerLinks ? groupSafeFeeOptions(payOptionsPaidByEOA, safeFeePayerLinks) : null),
    [payOptionsPaidByEOA, safeFeePayerLinks]
  )
  const hasSafeLinkedFeePayerGroups =
    !!safeFeeOptionGroups &&
    (!!safeFeeOptionGroups.owners.length || !!safeFeeOptionGroups.linked.length)

  const feeOptionSelectSections = useMemo(() => {
    if (!payOptionsPaidByUsOrGasTank.length && !payOptionsPaidByEOA.length)
      return [
        {
          data: [NO_FEE_OPTIONS],
          key: 'no-options'
        }
      ]

    const accountTokensSection = {
      title: {
        icon: FeeIcon,
        text: t('Fee tokens in this account')
      },
      data: payOptionsPaidByUsOrGasTank,
      key: 'account-tokens'
    }

    // Paying from an EOA publicly links it to the Safe, so the ones that reveal nothing new come first
    if (safeFeeOptionGroups) {
      const { owners, linked, notLinked } = safeFeeOptionGroups
      // "Other" only makes sense next to the owners and linked groups. Alone, it gets no title,
      // unless the account's own tokens are listed above it and need to be told apart from it
      let notLinkedTitle: { icon: typeof AssetIcon; text: string } | undefined = {
        icon: EyeIcon,
        text: t('Other')
      }
      if (!hasSafeLinkedFeePayerGroups) {
        notLinkedTitle = payOptionsPaidByUsOrGasTank.length
          ? { icon: AssetIcon, text: t('Native tokens from my EOAs') }
          : undefined
      }

      return [
        accountTokensSection,
        {
          title: { icon: MultiKeysIcon, text: t('Safe owners') },
          data: owners,
          key: 'safe-owners'
        },
        {
          title: { icon: LinkIcon, text: t('Used in Ambire for this Safe') },
          data: linked,
          key: 'safe-linked'
        },
        {
          title: notLinkedTitle,
          data: notLinked,
          key: 'safe-not-linked'
        }
      ]
    }

    return [
      accountTokensSection,
      {
        title: {
          icon: AssetIcon,
          text: t('Native tokens from my EOAs')
        },
        data: payOptionsPaidByEOA,
        key: 'eoa-tokens'
      }
    ]
  }, [
    hasSafeLinkedFeePayerGroups,
    payOptionsPaidByEOA,
    payOptionsPaidByUsOrGasTank,
    safeFeeOptionGroups,
    t
  ])

  // Derived from payValue instead of the controller flag, which lags behind a local payer pick
  // until the update round-trip completes and would briefly name the wrong payer
  const isFeePayerNotLinkedToSafe = useMemo(
    () =>
      !!payValue &&
      !!safeFeeOptionGroups?.notLinked.some((feeOption) => feeOption.value === payValue.value),
    [payValue, safeFeeOptionGroups]
  )

  const notLinkedToSafeWarning = useMemo(() => {
    if (!isFeePayerNotLinkedToSafe || !payValue || !safeFeeOptionGroups) return null

    const getPayerName = (feeOption: { paidBy: string; paidByAccountLabel?: string }) =>
      feeOption.paidByAccountLabel || shortenAddress(feeOption.paidBy, 13)
    const usableLinkedOptions = [
      ...safeFeeOptionGroups.owners,
      ...safeFeeOptionGroups.linked
    ].filter((feeOption) => !feeOption.disabled)
    // Same order as the default payer: the last one first, then owners, then linked
    const linkedAlternative =
      usableLinkedOptions.find(
        (feeOption) => feeOption.paidBy.toLowerCase() === safeFeePayerLinks?.lastUsed
      ) || usableLinkedOptions[0]

    return (
      <Alert
        type="warning"
        title={t('This links {{payer}} to this Safe', { payer: getPayerName(payValue) })}
        text={t(
          "Paying the fee from {{payer}} will show publicly that it belongs to the same owner as this Safe. This can't be undone.",
          { payer: getPayerName(payValue) }
        )}
        style={spacings.mtSm}
        buttonProps={
          linkedAlternative
            ? {
                text: t('Use {{payer}} instead', { payer: getPayerName(linkedAlternative) }),
                onPress: () => setFeeOption(linkedAlternative)
              }
            : undefined
        }
        testID="fee-payer-not-linked-to-safe-warning"
      />
    )
  }, [
    isFeePayerNotLinkedToSafe,
    payValue,
    safeFeeOptionGroups,
    safeFeePayerLinks?.lastUsed,
    setFeeOption,
    t
  ])

  const nativeFeeOption = signAccountOpState?.estimation.availableFeeOptions.find(
    (feeOption) =>
      feeOption.paidBy === signAccountOpState.accountOp.accountAddr &&
      feeOption.token.address === ZERO_ADDRESS
  )

  // A fee in another token is paid by the same account, so only the token changes
  const serviceFeeOption = useMemo(
    () =>
      nativeFeeOption && serviceFee?.token
        ? { ...nativeFeeOption, token: serviceFee.token }
        : nativeFeeOption,
    [nativeFeeOption, serviceFee]
  )

  const paidByNativeValue = useMemo(() => {
    if (!serviceFee || !signAccountOpState?.estimation.availableFeeOptions.length || !hasEstimation)
      return null

    if (!nativeFeeOption || !serviceFeeOption) return

    const mappedFeeOption = mapFeeOptions(
      nativeFeeOption,
      signAccountOpState,
      state.contacts,
      !!isViewOnly
    )
    mappedFeeOption.label = (
      <PayOption
        amount={BigInt(serviceFee.amount)}
        amountUsd={serviceFee.amountUSD}
        feeOption={serviceFeeOption}
        paidByAccountLabel={mappedFeeOption.paidByAccountLabel}
      />
    )
    return mappedFeeOption
  }, [
    serviceFee,
    signAccountOpState,
    hasEstimation,
    nativeFeeOption,
    serviceFeeOption,
    state.contacts,
    isViewOnly
  ])

  const speedUpMeta = signAccountOpState?.accountOp.meta?.speedUp
  const isCancelTransaction =
    !!signAccountOpState && isCancelAccountOp(signAccountOpState.accountOp)
  const isReplacingPendingAccountOp = !!signAccountOpState?.earlierPendingAccountOp?.isReplacing
  const earlierPendingAccountOpId = signAccountOpState?.earlierPendingAccountOp?.id
  // The fees of the transaction that this one speeds up, or replaces while in replace mode
  const replacedFees = useMemo(() => {
    if (speedUpMeta?.enabled && speedUpMeta.replacedFees) return speedUpMeta.replacedFees
    if (!isReplacingPendingAccountOp) return undefined

    const pendingAccountOp = findPendingAccountOpById(
      broadcastedButNotConfirmed,
      earlierPendingAccountOpId
    )
    return pendingAccountOp
      ? getReplacementAccountOp(pendingAccountOp, 'speedUp')?.meta?.speedUp?.replacedFees
      : undefined
  }, [
    broadcastedButNotConfirmed,
    earlierPendingAccountOpId,
    isReplacingPendingAccountOp,
    speedUpMeta
  ])
  // A Replace must pay at least as much more as a speed up of the pending transaction would
  const speedUpMinFees = useMemo(
    () => (replacedFees ? getMinReplacementFees(replacedFees) : undefined),
    [replacedFees]
  )

  const v1warning = useMemo(() => {
    return signAccountOpState?.warnings.find((w) => w.id === 'v1Acc')
  }, [signAccountOpState?.warnings])

  const currentGasPrice = useMemo(() => {
    const selectedFeeSpeed = signAccountOpState?.selectedFeeSpeed || FeeSpeed.Fast
    const selectedGasPrice =
      signAccountOpState?.selectedOptionGasPrices?.[selectedFeeSpeed]?.maxFeePerGas

    if (!selectedGasPrice || !signAccountOpState?.selectedOption) return ''

    return formatUnits(BigInt(selectedGasPrice), 'gwei')
  }, [
    signAccountOpState?.selectedOptionGasPrices,
    signAccountOpState?.selectedFeeSpeed,
    signAccountOpState?.selectedOption
  ])

  const currentMaxPriorityFeePerGas = useMemo(() => {
    const selectedFeeSpeed = signAccountOpState?.selectedFeeSpeed || FeeSpeed.Fast
    const selectedGasPrice =
      signAccountOpState?.selectedOptionGasPrices?.[selectedFeeSpeed]?.maxPriorityFeePerGas

    if (!selectedGasPrice || !signAccountOpState?.selectedOption) return ''

    return formatUnits(BigInt(selectedGasPrice), 'gwei')
  }, [
    signAccountOpState?.selectedOptionGasPrices,
    signAccountOpState?.selectedFeeSpeed,
    signAccountOpState?.selectedOption
  ])

  const currentGas = signAccountOpState?.accountOp.gasFeePayment?.simulatedGasLimit.toString() || ''
  const canSetCustomGasPrices = !!signAccountOpState?.canSetCustomGasPrices
  const canSetCustomGas = !!signAccountOpState?.canSetCustomGas
  // The replacement must be paid the same way as the pending transaction it replaces
  const isFeeTokenLockedBySpeedUp = !!speedUpMeta?.enabled || isReplacingPendingAccountOp
  // Not compared once the speed up is no longer needed, as the new fee won't be paid
  const isFeeComparisonNeeded =
    isReplacingPendingAccountOp ||
    (!!speedUpMeta?.enabled && signAccountOpState?.status?.type !== SigningStatus.SpeedUpNotNeeded)
  const speedUpOriginalFeeAmount = isFeeComparisonNeeded ? replacedFees?.amount : undefined
  const selectedFeeSpeedAmount = feeSpeeds.find(
    (speed) => speed.type === signAccountOpState?.selectedFeeSpeed
  )?.amount
  const isFeeTokenSelectDisabled =
    disabled ||
    isFeeTokenLockedBySpeedUp ||
    (!payOptionsPaidByUsOrGasTank.length && !payOptionsPaidByEOA.length) ||
    (!signAccountOpState?.selectedOption && !isSafeFeePayerChoiceRequired)

  const chooseSafeFeePayerOption = useMemo(
    () => ({
      ...NO_FEE_OPTIONS,
      value: 'choose-safe-fee-payer',
      label: t('Choose who pays the fee')
    }),
    [t]
  )

  const hasSelectedFeeOption = !!signAccountOpState?.selectedOption
  // Shown in the advanced options instead of the fields, so it's clear why they can't be changed
  const customGasPricesUnavailableReason = useMemo(() => {
    // Without a payer (e.g. a Safe waiting for one to be chosen) there are no gas values to adjust yet
    if (!hasSelectedFeeOption) {
      return {
        title: t('Choose who pays the fee'),
        text: t('Choose who pays the fee first. The fee can be adjusted after that.')
      }
    }
    if (canSetCustomGasPrices) return undefined

    const title = t('The fee is set automatically')
    const nativeSymbol = network?.nativeAssetSymbol || ''
    // A smart account pays its own fee through a service that sets it, so only another account can.
    // An upgraded basic account (7702) can set it when paying in the native token itself.
    // A Safe lists the other accounts split by how they relate to it, so it names those sections.
    // Without owner or linked groups the "Other" section loses its title, so none are named
    if (hasSafeLinkedFeePayerGroups) {
      return {
        title,
        text: t(
          'This Safe’s fee is handled for you. To set it yourself, pay the fee in {{nativeSymbol}} from one of your other accounts, listed under "Safe owners", "Used in Ambire for this Safe" or "Other".',
          { nativeSymbol }
        )
      }
    }

    if (safeFeeOptionGroups) {
      return {
        title,
        text: t(
          'This Safe’s fee is handled for you. To set it yourself, pay the fee in {{nativeSymbol}} from one of your other accounts.',
          { nativeSymbol }
        )
      }
    }

    if (isSmartAccount(signAccountOpState?.account)) {
      return {
        title,
        text: t(
          'This account’s fee is handled for you. To set it yourself, pay the fee in {{nativeSymbol}} from one of your other accounts, listed under "Native tokens from my EOAs".',
          { nativeSymbol }
        )
      }
    }

    return {
      title,
      text: t(
        'This account’s fee is handled for you. To set it yourself, pay the fee in {{nativeSymbol}}.',
        { nativeSymbol }
      )
    }
  }, [
    canSetCustomGasPrices,
    hasSafeLinkedFeePayerGroups,
    network?.nativeAssetSymbol,
    safeFeeOptionGroups,
    signAccountOpState?.account,
    hasSelectedFeeOption,
    t
  ])

  const openAdvancedOptions = useCallback(() => {
    openCustomGasPriceSheet()
  }, [openCustomGasPriceSheet])

  const estimationTitle = useMemo(() => {
    if (!signAccountOpState?.canAccountBroadcastByItself) return t('Broadcast from')

    return t('Network fee')
  }, [signAccountOpState?.canAccountBroadcastByItself, t])

  const isCustomFeeSpeedSelected = !!signAccountOpState?.hasCustomGasPrices

  const renderFeeSpeedSelectedOption = useCallback(
    ({ toggleMenu, isMenuOpen, selectRef }: RenderSelectedOptionParams) => {
      if (!selectedFee) return null

      return (
        <HoverablePressable
          onPress={toggleMenu}
          disabled={disabled}
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            {
              height: FEE_HEADER_BUTTON_SIZE,
              borderRadius: getPillRadius(FEE_HEADER_BUTTON_SIZE),
              paddingHorizontal: 10,
              backgroundColor: theme.fill
            },
            disabled && { opacity: DISABLED_OPACITY }
          ]}
          testID="fee-speed-select-trigger"
        >
          <View ref={selectRef} style={[flexbox.directionRow, flexbox.alignCenter]}>
            {isCustomFeeSpeedSelected ? (
              <EditPenIcon width={18} height={18} style={spacings.mrTy} />
            ) : (
              <GaugeIcon
                width={15}
                height={18}
                speed={selectedFee.speed.type}
                style={spacings.mrTy}
              />
            )}
            <Text
              fontSize={14}
              weight="medium"
              numberOfLines={1}
              testID={
                isCustomFeeSpeedSelected
                  ? SPEED_TEST_IDS.custom
                  : SPEED_TEST_IDS[selectedFee.speed.type]
              }
            >
              {isCustomFeeSpeedSelected ? t('Custom') : t(getFeeSpeedLabelText(selectedFee.speed))}
            </Text>
            <View style={spacings.mlTy}>
              {isMenuOpen ? (
                <ChevronUpIcon width={16} height={16} color={theme.secondaryText} />
              ) : (
                <ChevronDownIcon width={16} height={16} color={theme.secondaryText} />
              )}
            </View>
          </View>
        </HoverablePressable>
      )
    },
    [disabled, isCustomFeeSpeedSelected, selectedFee, t, theme.fill, theme.secondaryText]
  )

  const renderFeeSpeedSelect = useCallback(() => {
    if (!selectedFee) return null

    return (
      <Select
        // No speed is highlighted in the menu while custom gas prices are in use
        value={isCustomFeeSpeedSelected ? customFeeSpeedOption : selectedFee}
        // @ts-expect-error TODO: types mismatch
        setValue={onFeeSelect}
        options={feeSpeedOptions}
        renderSelectedOption={renderFeeSpeedSelectedOption}
        menuOptionHeight={isWeb ? 40 : undefined}
        // Grows the menu to the left, as the select sits at the right of the row.
        // Wider still if the fee token price is unavailable as the token amount takes up more space
        menuLeftHorizontalOffset={
          FEE_SPEED_MENU_EXTRA_WIDTH + (isFeeTokenPriceUnavailable ? 60 : 0)
        }
        menuPosition="top"
        bottomSheetTitle={t('Transaction speed')}
        withSearch={false}
        containerStyle={{ ...spacings.mb0, width: 'auto' }}
        disabled={disabled}
        testID="fee-speed-select"
      />
    )
  }, [
    customFeeSpeedOption,
    disabled,
    feeSpeedOptions,
    isFeeTokenPriceUnavailable,
    isCustomFeeSpeedSelected,
    onFeeSelect,
    renderFeeSpeedSelectedOption,
    selectedFee,
    t
  ])

  const renderFeeOptionSectionHeader = useCallback(({ section }: any) => {
    if (section.data.length === 0 || !section.title) return null

    return <TitleAndIcon icon={section.title.icon} title={section.title.text} />
  }, [])

  // A failure the estimation is still retrying keeps the "longer than usual"
  // warning below. Anything else is a dead end and is rendered elsewhere
  if (
    signAccountOpState &&
    signAccountOpState.estimation.status === EstimationStatus.Error &&
    !isRetryingEstimation
  ) {
    return null
  }

  if (!hasEstimation && (!!slowRequest || isRetryingEstimation)) {
    const messagePrefix = slowRequest
      ? 'Estimating this transaction is taking longer than usual.'
      : 'Estimating this transaction failed.'
    return (
      <View style={spacings.ptTy}>
        <Alert
          type="warning"
          title={`${messagePrefix} We'll keep trying, but it is possible that there's an issue with this network or RPC - please change your RPC provider or contact Ambire support if this issue persists.`}
        />
      </View>
    )
  }

  if (!signAccountOpState || (!payValue && !isSafeFeePayerChoiceRequired)) {
    if (enableErc4337Prompt) {
      return <View>{enableErc4337Prompt}</View>
    }

    return <EstimationSkeleton />
  }

  if (isSponsored) {
    return (
      <>
        {(!serviceFee || !paidByNativeValue || !nativeFeeOption) && (
          <Sponsored sponsor={sponsor} isOneClick={isOneClick} />
        )}
        <ServiceFee
          serviceFee={serviceFee}
          paidByNativeValue={paidByNativeValue}
          feeOption={serviceFeeOption}
        />
      </>
    )
  }

  if (isGaslessTransaction) {
    return (
      <Alert
        type="success"
        text={t('No fee payment required- this is a gasless (meta) transaction.')}
        style={spacings.mbSm}
      />
    )
  }

  return (
    <Fragment>
      <CustomGasPrice
        backgroundColor={theme.secondaryBackground}
        closeBottomSheet={() => closeCustomGasPriceSheet()}
        canSetCustomGas={canSetCustomGas}
        unavailableReason={customGasPricesUnavailableReason}
        currentGas={currentGas}
        currentMaxFeePerGas={currentGasPrice}
        currentMaxPriorityFeePerGas={currentMaxPriorityFeePerGas}
        is1559={network?.feeOptions?.is1559 === true}
        onSaveCustomGasPrices={(customGasPrices, customGasLimit) =>
          dispatchUpdate({ customGasPrices, customGasLimit })
        }
        selectedOption={signAccountOpState.selectedOption}
        sheetRef={customGasPriceSheetRef}
        speedUpMinFees={speedUpMinFees}
        isCancel={isCancelTransaction}
        networkSpeeds={networkFeeSpeeds}
        hasCustomGasPrices={isCustomFeeSpeedSelected}
        onResetCustomGas={resetCustomGas}
        isEstimationLoading={signAccountOpState.estimation.status === EstimationStatus.Loading}
      />
      <View>
        {!isViewOnly && (
          <ExtremeGasFeeWarning
            signAccountOpState={signAccountOpState}
            networkChainId={network?.chainId}
          />
        )}
        <BundlerWarning
          signAccountOpState={signAccountOpState}
          bundlerNonceDiscrepancy={bundlerNonceDiscrepancy}
          updateType={updateType}
        />
        {enableErc4337Prompt}
      </View>
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.justifySpaceBetween,
          spacings.mbTy,
          { height: FEE_HEADER_BUTTON_SIZE }
        ]}
      >
        <Text
          fontSize={16}
          weight="semiBold"
          numberOfLines={1}
          style={[flexbox.flex1, spacings.plTy]}
        >
          {estimationTitle}
        </Text>
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          {renderFeeSpeedSelect()}
          {signAccountOpState.canAccountBroadcastByItself && (
            <>
              <IconButton
                onPress={openAdvancedOptions}
                style={!!selectedFee && spacings.mlTy}
                accessibilityLabel={t('Advanced fee settings')}
                testID="advanced-options-button"
                icon={<SettingsIcon width={20} height={20} color={theme.secondaryText} />}
              />
            </>
          )}
        </View>
      </View>
      <View
        dataSet={createGlobalTooltipDataSet({
          id: 'fee-option-select-speed-up-locked',
          content: isReplacingPendingAccountOp
            ? t('To replace the earlier transaction, the fee is paid the same way as for it')
            : isCancelTransaction
              ? t('To cancel, the fee is paid the same way as your original transaction')
              : t('To speed up, the fee is paid the same way as your original transaction'),
          hidden: !isFeeTokenLockedBySpeedUp
        })}
      >
        <SectionedSelect
          setValue={setFeeOption}
          testID="fee-option-select"
          headerHeight={FEE_SECTION_LIST_MENU_HEADER_HEIGHT}
          sections={feeOptionSelectSections}
          renderSectionHeader={renderFeeOptionSectionHeader}
          containerStyle={spacings.mb0}
          // A grey pill in the footer, not an outlined field
          selectStyle={feeSelectStyle}
          value={
            payValue || (isSafeFeePayerChoiceRequired ? chooseSafeFeePayerOption : NO_FEE_OPTIONS)
          }
          disabled={isFeeTokenSelectDisabled}
          // Every fee option starts with its token's icon. Without one, only a line of text is shown
          hasRoundIcon={!!payValue}
          defaultValue={payValue ?? undefined}
          withSearch={!!payOptionsPaidByUsOrGasTank.length || !!payOptionsPaidByEOA.length}
          stickySectionHeadersEnabled
          menuPosition="top"
          bottomSheetTitle={t('Network fee')}
        />
      </View>
      {notLinkedToSafeWarning}
      {speedUpOriginalFeeAmount !== undefined &&
        selectedFeeSpeedAmount !== undefined &&
        !!signAccountOpState.selectedOption && (
          <SpeedUpFeeComparison
            token={signAccountOpState.selectedOption.token}
            originalAmount={speedUpOriginalFeeAmount}
            newAmount={selectedFeeSpeedAmount}
          />
        )}
      <DefaultFeeSelector
        networkName={network?.name}
        payValue={payValue}
        signAccountOpState={signAccountOpState}
        dispatchUpdate={dispatchUpdate}
        hasManyPayOptionsByUsOrGasTank={payOptionsPaidByUsOrGasTank.length > 1}
        baselineFeeOption={baselineFeeOption}
        style={[flexbox.alignCenter, spacings.mtSm, spacings.mb0]}
      />
      <ServiceFee
        serviceFee={serviceFee}
        paidByNativeValue={paidByNativeValue}
        feeOption={serviceFeeOption}
      />
      {v1warning && !signAccountOpState.errors.length && (
        <View
          style={[
            flexbox.directionRow,
            spacings.mt,
            flexbox.alignCenter,
            flexbox.justifySpaceBetween
          ]}
        >
          <Text fontSize={12} appearance="warningText" style={spacings.mr}>
            {t(v1warning.title)}
          </Text>
        </View>
      )}
    </Fragment>
  )
}

export default React.memo(Estimation)
