import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, ViewStyle } from 'react-native'

import {
  checkMevProtectionRpc,
  findMevProtectionService,
  getMevProtectionServices,
  MevProtectionRpcCheckResult,
  MevProtectionService
} from '@ambire-common/libs/mevProtection/mevProtection'
import { createMevProtectionClient } from '@ambire-common/services/provider'
import { isValidURL } from '@ambire-common/services/validations'
import OpenIcon from '@common/assets/svg/OpenIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import ButtonWithLoader from '@common/components/ButtonWithLoader/ButtonWithLoader'
import HoverablePressable from '@common/components/HoverablePressable'
import Input from '@common/components/Input'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

import MevProtectionServiceIcon from './MevProtectionServiceIcon'

const WIDE_MODAL_STYLE: ViewStyle = { maxWidth: 540, ...spacings.pvLg, ...spacings.phLg }

/** The first step explains MEV protection, the second one picks the service */
export type MevProtectionSetupStep = 1 | 2

type SelectedOption = MevProtectionService['id'] | 'custom'

type CheckFailure = Exclude<MevProtectionRpcCheckResult, 'ready'>

/** Why the URL can't be used, by the outcome of its check */
const CHECK_FAILURE_MESSAGES: Record<CheckFailure | 'invalidUrl', string> = {
  invalidUrl: 'Enter a full address that starts with https://',
  unreachable: "This address didn't answer. Check that you copied it correctly and try again.",
  wrongNetwork:
    'This address is for a different network, not {{networkName}}. Check that you copied the right address.',
  cannotSend:
    "This address doesn't take transactions. Use the address of an MEV protection service, not a regular one."
}

const isHttpsUrl = (url: string) => url.startsWith('https://') && isValidURL(url)

/** The option to preselect: the service already set up, or the first one offered */
const getInitialOption = (
  services: MevProtectionService[],
  currentRpcUrl?: string
): SelectedOption => {
  if (!currentRpcUrl) return services[0]?.id ?? 'custom'

  const service = findMevProtectionService(currentRpcUrl)
  // A personal URL of a service keeps the user's own settings, so it stays a custom one
  if (service && service.rpcUrl === currentRpcUrl) return service.id

  return 'custom'
}

/** The custom URL to prefill: the one already set up, if it isn't a preset */
const getInitialCustomUrl = (initialOption: SelectedOption, currentRpcUrl?: string) =>
  initialOption === 'custom' ? (currentRpcUrl ?? '') : ''

type Props = {
  chainId: bigint
  networkName: string
  initialStep: MevProtectionSetupStep
  /** The MEV protection URL already set up for the network, if any */
  currentRpcUrl?: string
  /** Called with the URL once it passed the check */
  onConfirm: (rpcUrl: string) => void
  /** Called once the closing animation ends, so the caller can unmount the sheet */
  onClosed: () => void
}

/**
 * Explains MEV protection (step 1) and lets the user pick the service to send
 * through (step 2). Opens itself on mount.
 */
const MevProtectionSetupSheet = ({
  chainId,
  networkName,
  initialStep,
  currentRpcUrl,
  onConfirm,
  onClosed
}: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { isCompactLayout } = useCompactLayout()
  const { ref: sheetRef, close } = useSheetRef()
  const services = useMemo(() => getMevProtectionServices(chainId), [chainId])
  const initialOption = useMemo(
    () => getInitialOption(services, currentRpcUrl),
    [services, currentRpcUrl]
  )
  const [step, setStep] = useState<MevProtectionSetupStep>(initialStep)
  const [selectedOption, setSelectedOption] = useState<SelectedOption>(initialOption)
  const [customUrl, setCustomUrl] = useState(() =>
    getInitialCustomUrl(initialOption, currentRpcUrl)
  )
  const [isChecking, setIsChecking] = useState(false)
  const [checkFailure, setCheckFailure] = useState<CheckFailure | 'invalidUrl' | null>(null)
  // Identifies the newest check, so an older one finishing later is ignored
  const checkIdRef = useRef(0)

  // A check still running when the sheet unmounts must not update its state
  useEffect(
    () => () => {
      checkIdRef.current += 1
    },
    []
  )

  const serviceDescriptions: Record<MevProtectionService['id'], string> = useMemo(
    () => ({
      flashbots: t(
        'Recommended. Run by Flashbots, an independent research group. Shares your transaction with many block builders, so it confirms quickly.'
      ),
      mevBlocker: t(
        'Run by CoW DAO and partners. Can pay you a refund when your trade creates extra value.'
      )
    }),
    [t]
  )

  const selectedRpcUrl = useMemo(() => {
    if (selectedOption === 'custom') return customUrl.trim()

    return services.find((service) => service.id === selectedOption)?.rpcUrl ?? ''
  }, [customUrl, selectedOption, services])

  const handleSelectOption = useCallback(
    (option: SelectedOption) => {
      if (option !== selectedOption) playHaptic('selection')
      checkIdRef.current += 1
      setIsChecking(false)
      setCheckFailure(null)
      setSelectedOption(option)
    },
    [selectedOption]
  )

  const handleCustomUrlChange = useCallback((url: string) => {
    checkIdRef.current += 1
    setIsChecking(false)
    setCheckFailure(null)
    setCustomUrl(url)
  }, [])

  const handleConfirm = useCallback(async () => {
    if (!isHttpsUrl(selectedRpcUrl)) {
      setCheckFailure('invalidUrl')
      playHaptic('error')
      return
    }

    checkIdRef.current += 1
    const checkId = checkIdRef.current
    setIsChecking(true)
    setCheckFailure(null)

    const result = await checkMevProtectionRpc(createMevProtectionClient(selectedRpcUrl), chainId)

    if (checkId !== checkIdRef.current) return
    setIsChecking(false)

    if (result !== 'ready') {
      setCheckFailure(result)
      playHaptic('error')
      return
    }

    playHaptic('success')
    onConfirm(selectedRpcUrl)
    close()
  }, [chainId, close, onConfirm, selectedRpcUrl])

  const handleOpenPersonalUrlSetup = useCallback((url: string) => {
    openInTab({ url }).catch((error) => {
      console.error('Opening the MEV protection service page failed', error)
    })
  }, [])

  const renderStepIndicator = () => (
    <View style={[flexbox.directionRow, spacings.mbSm]}>
      {([1, 2] as const).map((indicatorStep) => (
        <View
          key={indicatorStep}
          style={[
            flexbox.flex1,
            indicatorStep === 1 && spacings.mrMi,
            {
              height: 4,
              borderRadius: 2,
              backgroundColor:
                indicatorStep <= step ? theme.primaryAccent : theme.tertiaryBackground
            }
          ]}
        />
      ))}
    </View>
  )

  const renderExplainerPoint = (index: number, title: string, description: string) => (
    <View key={title} style={[flexbox.directionRow, spacings.mbSm]}>
      <View
        style={[
          flexbox.center,
          spacings.mrSm,
          {
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: theme.secondaryBackground
          }
        ]}
      >
        <Text fontSize={13} weight="semiBold" color={theme.primaryAccent}>
          {index}
        </Text>
      </View>
      <View style={flexbox.flex1}>
        <Text fontSize={14} weight="medium">
          {title}
        </Text>
        <Text fontSize={13} appearance="secondaryText">
          {description}
        </Text>
      </View>
    </View>
  )

  const renderStepOne = () => (
    <>
      <Text fontSize={13} appearance="secondaryText" style={spacings.mbMd}>
        {t(
          'Bots watch transactions while they wait to be confirmed. They can push in front of your swap and leave you with a worse price. This is called MEV (Maximal Extractable Value). MEV protection keeps your transaction out of their sight until it is confirmed.'
        )}
      </Text>
      {renderExplainerPoint(
        1,
        t('You sign as usual'),
        t('Nothing changes in how you review and approve transactions.')
      )}
      {renderExplainerPoint(
        2,
        t('Ambire hands it to a protection service'),
        t(
          'Instead of the public waiting room, your transaction goes straight to a protection service.'
        )
      )}
      {renderExplainerPoint(
        3,
        t('It is added to the blockchain directly'),
        t('Bots only see it once it is confirmed, when it is too late to act on it.')
      )}
      <View
        style={[
          flexbox.directionRow,
          spacings.phSm,
          spacings.pvSm,
          spacings.mtTy,
          { borderRadius: BORDER_RADIUS_NOTICE, backgroundColor: theme.warningBackground }
        ]}
      >
        <WarningIcon width={18} height={18} color={theme.warningDecorative} />
        <Text fontSize={13} appearance="secondaryText" style={[spacings.mlTy, flexbox.flex1]}>
          <Text fontSize={13} weight="medium">
            {t("Things it doesn't change. ")}
          </Text>
          {t(
            'Balances still load from your Default RPC URL. Smart Accounts are only covered when an EOA pays the fee, otherwise they send through a different service. Transactions can take a little longer to confirm.'
          )}
        </Text>
      </View>
    </>
  )

  const renderOption = ({
    option,
    title,
    description,
    children
  }: {
    option: SelectedOption
    title: string
    description: string
    children?: React.ReactNode
  }) => {
    const isSelected = selectedOption === option

    return (
      <HoverablePressable
        key={option}
        onPress={() => handleSelectOption(option)}
        style={[
          flexbox.directionRow,
          spacings.phSm,
          spacings.pvSm,
          spacings.mbSm,
          {
            borderRadius: BORDER_RADIUS_CARD,
            borderWidth: 1.5,
            borderColor: isSelected ? theme.primaryAccent : theme.secondaryBorder,
            backgroundColor: theme.primaryBackground
          }
        ]}
        testID={`mev-protection-option-${option}`}
      >
        <View
          style={[
            flexbox.center,
            spacings.mrSm,
            spacings.mtMi,
            {
              width: 18,
              height: 18,
              borderRadius: 9,
              borderWidth: 2,
              borderColor: isSelected ? theme.primaryAccent : theme.secondaryText
            }
          ]}
        >
          {isSelected && (
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: theme.primaryAccent
              }}
            />
          )}
        </View>
        <View style={flexbox.flex1}>
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            {option !== 'custom' && (
              <View style={spacings.mrTy}>
                <MevProtectionServiceIcon serviceId={option} size={16} />
              </View>
            )}
            <Text fontSize={14} weight="medium">
              {title}
            </Text>
          </View>
          <Text fontSize={12} appearance="secondaryText">
            {description}
          </Text>
          {children}
        </View>
      </HoverablePressable>
    )
  }

  const flashbots = services.find((service) => service.id === 'flashbots')

  const renderStepTwo = () => (
    <>
      <Text fontSize={13} appearance="secondaryText" style={spacings.mbMd}>
        {services.length
          ? t('These services are free. You can change this at any time.')
          : t(
              'There is no recommended service for {{networkName}} yet. You can use the address of one you trust.',
              { networkName }
            )}
      </Text>
      {services.map((service) =>
        renderOption({
          option: service.id,
          title: service.name,
          description: serviceDescriptions[service.id]
        })
      )}
      {renderOption({
        option: 'custom',
        title: t('Use my own address'),
        // Flashbots is offered only where it runs, so it's only mentioned there
        description: flashbots
          ? t(
              'Paste a personal Flashbots address or the address of any other MEV protection service.'
            )
          : t('Paste the address of an MEV protection service for {{networkName}}.', {
              networkName
            }),
        children:
          selectedOption === 'custom' ? (
            <>
              <Input
                value={customUrl}
                onChangeText={handleCustomUrlChange}
                // A Flashbots example would fail its check where Flashbots doesn't run
                placeholder={flashbots ? 'https://rpc.flashbots.net/fast?refund=…' : 'https://…'}
                backgroundColor={theme.secondaryBackground}
                containerStyle={{ ...spacings.mtTy, ...spacings.mb0 }}
                autoCapitalize="none"
                autoCorrect={false}
                testID="mev-protection-custom-url-input"
              />
              {!!flashbots?.personalUrlSetupUrl && (
                <HoverablePressable
                  onPress={() => handleOpenPersonalUrlSetup(flashbots.personalUrlSetupUrl!)}
                  style={[flexbox.directionRow, flexbox.alignCenter, spacings.mtTy]}
                >
                  <Text fontSize={12} weight="medium" color={theme.linkText}>
                    {t('Create a personal Flashbots address')}
                  </Text>
                  <OpenIcon width={12} height={12} color={theme.linkText} style={spacings.mlMi} />
                </HoverablePressable>
              )}
            </>
          ) : undefined
      })}
      {!!checkFailure && (
        <Text fontSize={13} color={theme.errorText} style={spacings.mtTy}>
          {t(CHECK_FAILURE_MESSAGES[checkFailure], { networkName })}
        </Text>
      )}
    </>
  )

  const getConfirmButtonText = () => {
    if (isChecking) return t('Checking...')
    // Protection is already on, so this only changes the service
    if (currentRpcUrl) return t('Save')

    return t('Turn on MEV protection')
  }

  const renderButtons = () => (
    <View style={[flexbox.directionRow, spacings.mtLg]}>
      {step === 1 ? (
        <>
          <Button
            type="outline"
            text={t('Not now')}
            onPress={close}
            hasBottomSpacing={false}
            style={[flexbox.flex1, spacings.mrTy]}
          />
          <Button
            type="primary"
            text={t('Continue')}
            onPress={() => setStep(2)}
            hasBottomSpacing={false}
            style={flexbox.flex1}
            testID="mev-protection-continue-button"
          />
        </>
      ) : (
        <>
          <Button
            type="outline"
            text={t('Back')}
            onPress={() => setStep(1)}
            // A check that ends after going back would still turn protection on
            disabled={isChecking}
            hasBottomSpacing={false}
            style={[flexbox.flex1, spacings.mrTy]}
          />
          <ButtonWithLoader
            type="primary"
            text={getConfirmButtonText()}
            onPress={handleConfirm}
            disabled={isChecking || !selectedRpcUrl}
            isLoading={isChecking}
            style={flexbox.flex1}
            testID="mev-protection-confirm-button"
          />
        </>
      )}
    </View>
  )

  return (
    <BottomSheet
      id="mev-protection-setup"
      // Narrow screens (side panel, mobile) get a regular bottom sheet, wide screens a centered modal
      type={isCompactLayout ? 'bottom-sheet' : 'modal'}
      sheetRef={sheetRef}
      closeBottomSheet={close}
      onClosed={onClosed}
      autoOpen
      style={isCompactLayout ? undefined : WIDE_MODAL_STYLE}
    >
      <SheetHeaderRow style={spacings.mbMd}>
        <Text fontSize={20} weight="medium">
          {step === 1 ? t('How MEV protection works') : t('Choose a protection service')}
        </Text>
      </SheetHeaderRow>
      {renderStepIndicator()}
      <Text fontSize={12} appearance="secondaryText" style={spacings.mbSm}>
        {t('Step {{step}} of 2', { step })}
      </Text>
      {step === 1 ? renderStepOne() : renderStepTwo()}
      {renderButtons()}
    </BottomSheet>
  )
}

export default React.memo(MevProtectionSetupSheet)
