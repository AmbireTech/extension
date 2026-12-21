import React, { FC, memo, ReactNode, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ViewStyle } from 'react-native'

import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import { textToValidDecimal } from '@ambire-common/utils/numbers/formatters'
import TokenAndAmountSelector from '@common/components/TokenAndAmountSelector'
import Select, { SectionedSelect } from '@common/components/Select'
import { SectionedSelectProps, SelectValue } from '@common/components/Select/types'
import useController from '@common/hooks/useController'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  getSliderAmountFieldValue,
  parseSliderAmount,
  SLIDER_FIAT_DECIMALS,
  toFiatSliderAmount
} from '@common/utils/amountSlider'

import type { AmountAdjustmentInfo } from '@ambire-common/interfaces/transfer'
import type { TokenResult } from '@ambire-common/libs/portfolio'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

import AmountAdjustmentIndicator from './AmountAdjustmentIndicator'

const SECTION_MENU_HEADER_HEIGHT = 50

type Props = {
  label: string
  /** Puts the label left of the balance, on the same row, to save height. */
  isLabelInline?: boolean
  /** Amounts to pick with one tap, shown in place of the slider. */
  amountPresets?: ReactNode
  fromTokenOptions: SelectValue[]
  fromTokenValue?: SelectValue
  fromAmountValue: string
  fromTokenAmountSelectDisabled: boolean
  handleChangeFromToken: (value: SelectValue) => void
  // Narrowed so non-portfolio tokens can be passed too
  fromSelectedToken: Pick<TokenResult, 'symbol' | 'priceIn' | 'decimals'> | null
  fromAmount?: string
  fromAmountInFiat?: string
  fromAmountFieldMode: 'token' | 'fiat'
  maxFromAmount: string
  validateFromAmount: {
    /** A node to style a part of it, e.g. an amount with a tooltip, as nested text. */
    message?: ReactNode
    success?: boolean
    severity?: 'error' | 'warning' | 'info' | 'success'
  }
  onFromAmountChange: (value: string) => void
  handleSwitchFromAmountFieldMode: () => void
  handleSetMaxFromAmount: () => void
  inputTestId?: string
  selectTestId?: string
  maxAmountDisabled?: boolean
  simulationFailed?: boolean
  /** How much of the max amount was kept for the network fee, shown under the amount. `null` while
   * the amount isn't adjusted, left out by screens that never show it. */
  amountAdjustmentInfo?: AmountAdjustmentInfo | null
  sections?: SectionedSelectProps['sections']
  renderSectionHeader?: SectionedSelectProps['renderSectionHeader']
  /** For sections whose headers differ in height, or hide when a search leaves them empty. */
  getSectionHeaderHeight?: SectionedSelectProps['getSectionHeaderHeight']
  /** The height of each option in the sections, when it is not the select's default. */
  sectionOptionHeight?: number
  /** Whether the max amount is loading. Defaults to the selected account's portfolio state. */
  isMaxAmountLoading?: boolean
  /** Extra styling for the amount slider's own row, e.g. to give it room before the panel ends. */
  sliderStyle?: ViewStyle
  /** Shown at the bottom of the panel, e.g. what makes the amount a risk. */
  customBottomLabel?: ReactNode
}

const selectPortfolio = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.portfolio

const SendToken: FC<Props> = ({
  label,
  isLabelInline,
  amountPresets,
  fromTokenOptions,
  fromTokenValue,
  fromAmountValue,
  fromTokenAmountSelectDisabled,
  handleChangeFromToken,
  fromSelectedToken,
  fromAmount,
  fromAmountInFiat,
  fromAmountFieldMode,
  maxFromAmount,
  validateFromAmount,
  onFromAmountChange,
  handleSwitchFromAmountFieldMode,
  handleSetMaxFromAmount,
  inputTestId,
  selectTestId,
  maxAmountDisabled,
  simulationFailed,
  amountAdjustmentInfo,
  sections,
  renderSectionHeader,
  getSectionHeaderHeight,
  sectionOptionHeight,
  isMaxAmountLoading,
  sliderStyle,
  customBottomLabel
}) => {
  const { state: portfolio } = useController('SelectedAccountController', selectPortfolio)
  const { t } = useTranslation()

  const handleOnChangeTextAndFormat = useCallback(
    (text: string) => {
      let formatted = textToValidDecimal(text)

      if (formatted !== fromAmountValue) {
        onFromAmountChange(formatted)
      }
    },
    [fromAmountValue, onFromAmountChange]
  )

  const nonEmptySections = useMemo(() => sections?.filter((s) => s.data.length > 0), [sections])

  // The slider moves whichever amount the field is currently showing, so its axis is the token's
  // own balance in token mode and that same balance priced in USD in fiat mode.
  const tokenDecimals = fromSelectedToken?.decimals ?? 0
  const sliderDecimals = fromAmountFieldMode === 'fiat' ? SLIDER_FIAT_DECIMALS : tokenDecimals
  const tokenUsdPrice = fromSelectedToken?.priceIn.find(
    ({ baseCurrency }) => baseCurrency.toLowerCase() === 'usd'
  )?.price

  // Under the amount, which is what the network fee was taken from
  const amountAdjustmentIndicator = useMemo(
    () =>
      amountAdjustmentInfo ? (
        <AmountAdjustmentIndicator info={amountAdjustmentInfo} tokenUsdPrice={tokenUsdPrice} />
      ) : undefined,
    [amountAdjustmentInfo, tokenUsdPrice]
  )

  const maxTokenAmount = parseSliderAmount(maxFromAmount, tokenDecimals)
  const maxSliderAmount =
    fromAmountFieldMode === 'fiat'
      ? toFiatSliderAmount(maxTokenAmount, tokenDecimals, tokenUsdPrice)
      : maxTokenAmount
  const sliderAmount = parseSliderAmount(fromAmountValue, sliderDecimals)
  const handleSliderValueChange = useCallback(
    (nextAmount: bigint) => {
      // Sliding all the way is the same as pressing Max, so the controller sets the exact max
      // itself (incl. any fee it reserves) instead of the slider's converted approximation of it.
      if (maxSliderAmount > 0n && nextAmount >= maxSliderAmount) {
        handleSetMaxFromAmount()
        return
      }

      onFromAmountChange(getSliderAmountFieldValue(nextAmount, sliderDecimals))
    },
    [handleSetMaxFromAmount, maxSliderAmount, onFromAmountChange, sliderDecimals]
  )

  const tokenSelect = nonEmptySections?.length ? (
    <SectionedSelect
      setValue={handleChangeFromToken}
      sections={nonEmptySections}
      value={fromTokenValue}
      testID={selectTestId}
      bottomSheetTitle={t('Send token')}
      searchPlaceholder={t('Token name or address...')}
      emptyListPlaceholderText={t('No tokens found.')}
      containerStyle={{ ...spacings.mb0, ...flexbox.flex1 }}
      // Closer to the edge on the left, for the token's round icon; the chevron sits as far in as
      // a field's
      selectStyle={spacings.plTy}
      mode="bottomSheet"
      headerHeight={SECTION_MENU_HEADER_HEIGHT}
      getSectionHeaderHeight={getSectionHeaderHeight}
      menuOptionHeight={sectionOptionHeight}
      renderSectionHeader={renderSectionHeader}
      disabled={fromTokenAmountSelectDisabled}
      stickySectionHeadersEnabled
    />
  ) : (
    <Select
      setValue={handleChangeFromToken}
      options={fromTokenOptions}
      value={fromTokenValue}
      testID={selectTestId}
      bottomSheetTitle={t('Send token')}
      searchPlaceholder={t('Token name or address...')}
      emptyListPlaceholderText={t('No tokens found.')}
      containerStyle={{ ...spacings.mb0, ...flexbox.flex1 }}
      // Closer to the edge on the left, for the token's round icon; the chevron sits as far in as
      // a field's
      selectStyle={spacings.plTy}
      mode="bottomSheet"
      disabled={fromTokenAmountSelectDisabled}
    />
  )

  const balance = useMemo(
    () => ({
      amount: Number(maxFromAmount),
      symbol: fromSelectedToken?.symbol || '',
      isLoading: isMaxAmountLoading ?? !portfolio?.isReadyToVisualize,
      isInaccurate: simulationFailed
    }),
    [
      maxFromAmount,
      fromSelectedToken?.symbol,
      isMaxAmountLoading,
      portfolio?.isReadyToVisualize,
      simulationFailed
    ]
  )

  const hasPrice = !!fromSelectedToken && fromSelectedToken.priceIn.length !== 0
  const amountFieldModeSwitch = useMemo(
    () =>
      hasPrice
        ? {
            label:
              fromAmountFieldMode === 'token'
                ? `${
                    fromAmountInFiat
                      ? formatDecimals(parseFloat(fromAmountInFiat || '0'), 'price')
                      : '$0'
                  }`
                : `${fromAmount ? formatDecimals(parseFloat(fromAmount), 'amount') : 0} ${
                    fromSelectedToken?.symbol
                  }`,
            onPress: handleSwitchFromAmountFieldMode
          }
        : undefined,
    [
      hasPrice,
      fromAmountFieldMode,
      fromAmountInFiat,
      fromAmount,
      fromSelectedToken?.symbol,
      handleSwitchFromAmountFieldMode
    ]
  )

  const slider = useMemo(
    () => ({
      value: sliderAmount,
      maximumValue: maxSliderAmount,
      onValueChange: handleSliderValueChange
    }),
    [sliderAmount, maxSliderAmount, handleSliderValueChange]
  )

  const message = useMemo(
    () => ({ text: validateFromAmount?.message, severity: validateFromAmount?.severity }),
    [validateFromAmount?.message, validateFromAmount?.severity]
  )

  const testIDs = useMemo(
    () => ({
      amount: inputTestId,
      amountFieldModeSwitch: 'switch-currency-sab',
      maxButton: 'max-amount-button'
    }),
    [inputTestId]
  )

  return (
    <TokenAndAmountSelector
      label={label}
      isLabelInline={isLabelInline}
      token={tokenSelect}
      balance={balance}
      amountFieldModeSwitch={amountFieldModeSwitch}
      amountFieldMode={fromAmountFieldMode}
      amount={fromAmountValue}
      onAmountChange={handleOnChangeTextAndFormat}
      disabled={fromTokenAmountSelectDisabled}
      slider={slider}
      amountPresets={amountPresets}
      onMaxPress={handleSetMaxFromAmount}
      isMaxDisabled={maxAmountDisabled || !Number(maxFromAmount)}
      amountNote={amountAdjustmentIndicator}
      // Only screens that can show the note pass `amountAdjustmentInfo` (Send, `null` while the
      // amount isn't adjusted), so they keep room for it. Others leave it out and keep their layout
      isAmountNoteSpaceReserved={amountAdjustmentInfo !== undefined}
      message={message}
      testIDs={testIDs}
      sliderStyle={sliderStyle}
    >
      {customBottomLabel}
    </TokenAndAmountSelector>
  )
}

export default memo(SendToken)
