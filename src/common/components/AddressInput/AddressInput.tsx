import React, { useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { TextInput, View } from 'react-native'

import { AddressState } from '@ambire-common/interfaces/domains'
import { validateAddress, Validation } from '@ambire-common/services/validations'
import { getAddressFromAddressState, getResolvedDomainName } from '@ambire-common/utils/domains'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import CloseIcon from '@common/assets/svg/CloseIcon'
import CopyIcon from '@common/assets/svg/CopyIcon'
import AddressBookContact from '@common/components/AddressBookContact'
import AddressInputFixNotice, {
  isFixableErrorId
} from '@common/components/AddressInput/AddressInputFixNotice'
import AddressScanButton from '@common/components/AddressInput/AddressScanButton'
import IconButton, { getFieldIconButtonSurface } from '@common/components/IconButton'
import Input, { InputProps } from '@common/components/Input'
import NameServiceIcon from '@common/components/NameServiceIcon'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { NO_AUTOFILL_PROPS } from '@common/constants/textInput'
import useController from '@common/hooks/useController'
import useEnabledNameServices from '@common/hooks/useEnabledNameServices'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { setStringAsync } from '@common/utils/clipboard'

import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

// A web row can't shorten an address in its middle to fit, so the contact in a field, next to
// its copy and clear buttons, gets a fixed length that fits the popup
const WEB_CONTACT_ADDRESS_MAX_LENGTH = 32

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
  const { styles, theme } = useTheme(getStyles)
  const fieldButtonSurface = getFieldIconButtonSurface(theme, rest.backgroundColor)
  const contactAddressMaxLength =
    plainAddressMaxLength ?? (isWeb ? WEB_CONTACT_ADDRESS_MAX_LENGTH : undefined)
  const { state: contacts } = useController('AddressBookController', selectContacts)
  const { state: domains } = useController('DomainsController', selectDomains)
  const { addressInputLabel } = useEnabledNameServices()
  const { message, severity } = validation
  const isError = severity === 'error'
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

  const fixNotice = isFixableErrorId(validation.id) && (
    <AddressInputFixNotice errorId={validation.id} message={message} value={value || ''} />
  )

  const handleClear = useCallback(() => {
    !!onChangeText && onChangeText('')
    inputRef?.current?.focus()
    !!onClearButtonPress && onClearButtonPress()
  }, [onChangeText, onClearButtonPress])

  const isValidAddress = useMemo(() => validateAddress(address).severity === 'success', [address])
  const isDetailsShown = !!withDetails && isValidAddress
  // The round avatar sits as far from the field's round end as from its top, like the clear
  // button on the right and a token select's icon
  const inputStyle = useMemo(
    () =>
      isDetailsShown
        ? [
            ...(Array.isArray(rest.inputStyle) ? rest.inputStyle : [rest.inputStyle ?? {}]),
            { paddingLeft: SPACING_TY }
          ]
        : rest.inputStyle,
    [isDetailsShown, rest.inputStyle]
  )

  // Ensure the displayed name is the normalized one stored by the resolver, not the raw field value
  const resolvedDomainName = useMemo(
    () => getResolvedDomainName(domains, { resolvedAddress, resolvedAddressType }),
    [domains, resolvedAddress, resolvedAddressType]
  )

  // Scan while empty, clear once filled, unless the caller brings its own button
  const renderFieldButton = () => {
    if (rest.button) return null
    if (!value && onScanAddress)
      return (
        <AddressScanButton
          onScanned={onScanAddress}
          surface={fieldButtonSurface}
          style={spacings.mrTy}
        />
      )
    if (!isClearButtonVisible) return null

    return (
      <IconButton
        size="small"
        surface={fieldButtonSurface}
        onPress={handleClear}
        accessibilityLabel={t('Clear')}
        style={spacings.mrTy}
        icon={<CloseIcon width={8} height={8} color={theme.secondaryText} />}
      />
    )
  }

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
        inputStyle={inputStyle}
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
        error={isError && !fixNotice ? message : ''}
        customBottomLabel={fixNotice || customBottomLabel}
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
                        <NameServiceIcon id={resolvedAddressType} />
                      </View>
                    )}
                  </View>
                </>
              ))}
            {renderFieldButton()}
          </>
        }
        customInputContent={
          isDetailsShown ? (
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
                plainAddressMaxLength={contactAddressMaxLength}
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
      />
    </>
  )
}

export default React.memo(AddressInput)
