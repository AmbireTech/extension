import React, { useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { TextInput, View } from 'react-native'

import { AddressState } from '@ambire-common/interfaces/domains'
import { NAME_SERVICE_LABELS } from '@ambire-common/services/nameResolvers'
import { validateAddress, Validation } from '@ambire-common/services/validations'
import { getAddressFromAddressState, getResolvedDomainName } from '@ambire-common/utils/domains'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import CloseIcon from '@common/assets/svg/CloseIcon'
import CopyIcon from '@common/assets/svg/CopyIcon'
import EnsIcon from '@common/assets/svg/EnsIcon'
import GnsIcon from '@common/assets/svg/GnsIcon'
import NamoshiIcon from '@common/assets/svg/NamoshiIcon'
import WnsIcon from '@common/assets/svg/WnsIcon'
import AddressBookContact from '@common/components/AddressBookContact'
import AddressScanButton from '@common/components/AddressInput/AddressScanButton'
import Input, { InputProps } from '@common/components/Input'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { NO_AUTOFILL_PROPS } from '@common/constants/textInput'
import { getTurnedOffNameServiceId } from '@common/hooks/useAddressInput/utils/nameServices'
import useController from '@common/hooks/useController'
import useEnabledNameServices from '@common/hooks/useEnabledNameServices'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { setStringAsync } from '@common/utils/clipboard'

import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props extends InputProps {
  withDetails?: boolean
  resolvedAddress: AddressState['resolvedAddress']
  resolvedAddressType: AddressState['resolvedAddressType']
  addressHighlight?: {
    prefix: number
    suffix: number
    color: 'errorText'
    differingFrom?: string
  }
  isRecipientDomainResolving: boolean
  validation: Validation
  label?: string
  onClearButtonPress?: () => void
  renderConfirmAddress?: () => React.ReactNode
  // When provided, a scan icon is shown that opens a camera QR scanner
  // (mobile only) and passes the scanned address back. No-op on web.
  onScanAddress?: (address: string) => void
  // Shortens the address of the entered contact, for a container too narrow to fit a full one.
  plainAddressMaxLength?: number
  /**
   * Shows a valid address like any other value: no "Valid address" label and no success
   * border. The validation still runs and its errors and other messages still show. As that
   * leaves the line under the input empty most of the time, it isn't kept for a message either.
   */
  isSuccessHidden?: boolean
}

const selectContacts = (state: AllControllersMappingType['AddressBookController']) => state.contacts
const selectDomains = (state: AllControllersMappingType['DomainsController']) => state.domains

const AddressInput: React.FC<Props> = ({
  withDetails,
  onChangeText,
  resolvedAddress,
  resolvedAddressType,
  addressHighlight,
  isRecipientDomainResolving,
  label,
  validation,
  containerStyle = {},
  placeholder,
  childrenBeforeButtons,
  onClearButtonPress,
  value,
  renderConfirmAddress,
  onScanAddress,
  plainAddressMaxLength,
  isSuccessHidden = false,
  customBottomLabel,
  // Without the success label, the line kept for messages would be empty most of the time
  preventJumpOnValidationChange = !isSuccessHidden,
  ...rest
}) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { styles } = useTheme(getStyles)
  const { state: contacts } = useController('AddressBookController', selectContacts)
  const { state: domains } = useController('DomainsController', selectDomains)
  const { addressInputLabel, disabledNameServiceIds, setNameServiceEnabled } =
    useEnabledNameServices()
  const { message, severity } = validation
  const isError = severity === 'error'
  // The validation is debounced, so it may still be about the previous value
  const turnedOffNameServiceId =
    validation.id === 'name_service_turned_off'
      ? getTurnedOffNameServiceId(value || '', disabledNameServiceIds)
      : null
  const isSuccessShown = !(isSuccessHidden && severity === 'success')

  const isValidationInDomainResolvingState = message === 'Resolving domain...'
  const inputRef = useRef<TextInput | null>(null)
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })
  const setInputRef = useCallback((ref: TextInput | null) => {
    if (ref) inputRef.current = ref
  }, [])

  const handleCopyResolvedAddress = useCallback(async () => {
    if (resolvedAddress) {
      try {
        await setStringAsync(resolvedAddress)
        addToast(t('Copied to clipboard!'), { timeout: 2500 })
      } catch {
        addToast(t('Failed to copy address to clipboard'), { type: 'error' })
      }
    }
  }, [addToast, resolvedAddress, t])

  const address = getAddressFromAddressState({
    resolvedAddress,
    fieldValue: value || ''
  })

  const isClearButtonVisible = !rest.button && !!value && !!withDetails

  const turnOnNameService = useCallback(() => {
    if (!turnedOffNameServiceId) return

    playHaptic('selection')
    setNameServiceEnabled(turnedOffNameServiceId, true)
  }, [turnedOffNameServiceId, setNameServiceEnabled])

  const [bindTurnOnAnim, turnOnAnimStyle] = useHover({ preset: 'opacityInverted' })
  const nameServiceTurnedOffNotice = !!turnedOffNameServiceId && (
    <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap]}>
      <Text fontSize={12} appearance="errorText" style={spacings.mrTy}>
        {t('{{service}} names are turned off', {
          service: NAME_SERVICE_LABELS[turnedOffNameServiceId]
        })}
      </Text>
      <AnimatedPressable
        onPress={turnOnNameService}
        style={turnOnAnimStyle}
        testID="address-input-turn-on-name-service"
        {...bindTurnOnAnim}
      >
        <Text fontSize={12} weight="medium" style={{ textDecorationLine: 'underline' }}>
          {t('Turn on')}
        </Text>
      </AnimatedPressable>
    </View>
  )

  const handleClear = useCallback(() => {
    !!onChangeText && onChangeText('')
    inputRef?.current?.focus()
    !!onClearButtonPress && onClearButtonPress()
  }, [onChangeText, onClearButtonPress])

  const isValidAddress = useMemo(() => validateAddress(address).severity === 'success', [address])

  // Ensure the displayed name is the normalized one stored by the resolver, not the raw field value
  const resolvedDomainName = useMemo(
    () => getResolvedDomainName(domains, { resolvedAddress, resolvedAddressType }),
    [domains, resolvedAddress, resolvedAddressType]
  )

  return (
    <>
      {label && (
        <Text fontSize={14} appearance="secondaryText" weight="regular" style={styles.label}>
          {label}
        </Text>
      )}
      <Input
        {...NO_AUTOFILL_PROPS}
        // Stops the keyboard from adding a space after the dot when typing a domain, like name.eth.
        // Mobile only, because on web it sets `type="url"` on the input.
        keyboardType={isMobile ? 'url' : undefined}
        // Purposefully spread props here, so that we don't override AddressInput's props
        {...rest}
        value={value}
        setInputRef={setInputRef}
        onChangeText={onChangeText}
        testID={rest.testID || 'address-ens-field'}
        containerStyle={containerStyle}
        validLabel={
          !isError && severity !== 'info' && !isValidationInDomainResolvingState && isSuccessShown
            ? message
            : ''
        }
        validLabelAppearance={severity ? `${severity}Text` : undefined}
        // The notice takes the place of the error, as it carries a button to fix it
        error={isError && !turnedOffNameServiceId ? message : ''}
        customBottomLabel={nameServiceTurnedOffNotice || customBottomLabel}
        isValid={!isError && !isValidationInDomainResolvingState && isSuccessShown}
        placeholder={placeholder || addressInputLabel}
        bottomLabelStyle={styles.bottomLabel}
        info={
          !isError && severity === 'info'
            ? message
            : isValidationInDomainResolvingState
              ? t('Resolving domain...')
              : ''
        }
        renderConfirmAddress={renderConfirmAddress}
        preventJumpOnValidationChange={preventJumpOnValidationChange}
        childrenBeforeButtons={
          <>
            {childrenBeforeButtons ||
              (!withDetails && (
                <>
                  {resolvedAddress && !isRecipientDomainResolving ? (
                    <AnimatedPressable
                      style={[
                        flexbox.alignCenter,
                        flexbox.directionRow,
                        { flexShrink: 1 },
                        animStyle
                      ]}
                      onPress={handleCopyResolvedAddress}
                      {...bindAnim}
                    >
                      <Text style={{ flexShrink: 1 }} numberOfLines={1}>
                        <Text
                          style={{
                            flex: 1
                          }}
                          fontSize={12}
                          appearance="secondaryText"
                          numberOfLines={1}
                          ellipsizeMode="head"
                        >
                          ({shortenAddress(resolvedAddress, 18)})
                        </Text>
                      </Text>
                      <CopyIcon width={16} height={16} style={[spacings.mlMi, { minWidth: 16 }]} />
                    </AnimatedPressable>
                  ) : null}
                  <View style={[styles.domainIcons, rest.button ? spacings.pr0 : spacings.prSm]}>
                    {!!resolvedAddressType && (
                      <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                        {resolvedAddressType === 'ens' && <EnsIcon state="fresh" />}
                        {resolvedAddressType === 'namoshi' && <NamoshiIcon isActive />}
                        {resolvedAddressType === 'gns' && <GnsIcon isActive />}
                        {resolvedAddressType === 'wns' && <WnsIcon isActive />}
                      </View>
                    )}
                  </View>
                </>
              ))}
          </>
        }
        customInputContent={
          !!withDetails && !!isValidAddress ? (
            <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter]}>
              <AddressBookContact
                avatarSize={36}
                key={address}
                style={{
                  borderRadius: 0,
                  ...spacings.ph0,
                  ...spacings.pv0,
                  ...flexbox.flex1
                }}
                address={address}
                addressHighlight={addressHighlight}
                plainAddressMaxLength={plainAddressMaxLength}
                name={
                  (contacts.find((c) => c.address.toLowerCase() === address.toLowerCase())?.name ||
                    resolvedDomainName) ??
                  undefined
                }
                withCopy={isWeb}
                isActive
              />
            </View>
          ) : null
        }
        button={
          rest.button ||
          (!value && onScanAddress ? (
            <AddressScanButton onScanned={onScanAddress} />
          ) : isClearButtonVisible ? (
            <View style={{ width: 24, height: 24, ...flexbox.center }}>
              <CloseIcon width={12} height={12} strokeWidth="1.75" />
            </View>
          ) : null)
        }
        buttonProps={
          isClearButtonVisible ? { ...rest.buttonProps, onPress: handleClear } : rest.buttonProps
        }
      />
    </>
  )
}

export default React.memo(AddressInput)
