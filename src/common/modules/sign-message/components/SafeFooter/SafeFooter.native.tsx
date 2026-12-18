import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleProp, View, ViewStyle } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import { Props as ButtonProps } from '@common/components/Button'
import Spinner from '@common/components/Spinner'
import RejectRequestButton from '@common/modules/action-requests/components/RejectRequestButton'
import SafeOwners from '@common/modules/sign-account-op/components/SafeOwners'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import SafeSignButton from './SafeSignButton'

const SafeFooter = ({
  account,
  onSign,
  isSignLoading,
  signingKeyAddr,
  chainId,
  signed = [],
  importedKeys,
  threshold,
  isSignDisabled,
  notReadyButtonText,
  shouldHoldToProceed,
  holdToProceedButtonType,
  holdToProceedKey,
  onAcknowledgeBanners,
  onReject
}: {
  account: Account
  onSign?: (signingKeyAddr: Key['addr'], _chosenSigningKeyType: Key['type']) => void
  isSignLoading: boolean
  signingKeyAddr: string | null
  chainId: string
  signed: string[]
  importedKeys: Key[]
  threshold: number
  isSignDisabled: boolean
  notReadyButtonText: string | null
  shouldHoldToProceed: boolean
  holdToProceedButtonType: 'dangerFilled' | 'warning' | 'primary'
  holdToProceedKey: string
  onAcknowledgeBanners: () => void
  onReject: () => void
}) => {
  const { t } = useTranslation()
  const [showSafeSigners, setShowSafeSigners] = useState(false)

  const areSignersShown = showSafeSigners && !shouldHoldToProceed

  const isSingle = useMemo(() => {
    return threshold === 1 && importedKeys.length === 1
  }, [threshold, importedKeys.length])

  const onSingleSignerSign = useCallback(() => {
    if (!isSingle || !onSign) return
    const signer = importedKeys[0]
    if (!signer) return
    onSign(signer.addr, signer.type)
  }, [isSingle, onSign, importedKeys])

  const handleSignButtonPress = useCallback(() => {
    onAcknowledgeBanners()
    if (isSingle) {
      onSingleSignerSign()
      return
    }

    setShowSafeSigners((prev) => (shouldHoldToProceed ? true : !prev))
  }, [onAcknowledgeBanners, isSingle, onSingleSignerSign, shouldHoldToProceed])

  const rejectButton = (props?: { size?: ButtonProps['size']; style?: ButtonProps['style'] }) => (
    <RejectRequestButton
      text={t('Reject')}
      hasBottomSpacing={false}
      onReject={onReject}
      optionsTitle={t('Reject request')}
      rejectOptionText={t('Reject this request')}
      {...props}
    />
  )

  const signButton = (style?: StyleProp<ViewStyle>) => (
    <SafeSignButton
      isSingle={isSingle}
      areSignersShown={areSignersShown}
      isSignDisabled={isSignDisabled}
      notReadyButtonText={notReadyButtonText}
      shouldHoldToProceed={shouldHoldToProceed}
      holdToProceedButtonType={holdToProceedButtonType}
      holdToProceedKey={holdToProceedKey}
      onPress={handleSignButtonPress}
      style={style}
    />
  )

  return (
    <View style={[spacings.ptSm, spacings.phSm]}>
      {areSignersShown && (
        <SafeOwners
          account={account}
          isSignLoading={isSignLoading}
          isSignDisabled={isSignDisabled}
          onSign={onSign}
          chainId={chainId}
          signed={signed}
          importedKeys={importedKeys}
          threshold={threshold}
          signingKeyAddr={signingKeyAddr}
          style={spacings.mbXl}
        />
      )}
      {threshold === 0 && (
        <View style={[flexbox.directionRow, { columnGap: SPACING_TY }]}>
          <View style={flexbox.flex1}>{rejectButton({ size: 'large' })}</View>
        </View>
      )}
      {threshold > 0 && isSingle && (
        <View style={[flexbox.directionRow, { columnGap: SPACING_TY }]}>
          <View style={flexbox.flex1}>{rejectButton({ size: 'large' })}</View>
          <View style={flexbox.flex1}>{signButton({ width: '100%' })}</View>
        </View>
      )}
      {threshold > 0 &&
        !isSingle &&
        (threshold > signed.length ? (
          <View style={[flexbox.directionRow, { columnGap: SPACING_TY }]}>
            <View style={flexbox.flex1}>{rejectButton({ size: 'large' })}</View>
            <View style={flexbox.flex1}>{signButton({ width: '100%' })}</View>
          </View>
        ) : (
          <View style={flexbox.center}>
            <Spinner
              style={{
                width: 28,
                height: 28,
                marginTop: 14,
                marginBottom: 14
              }}
            />
          </View>
        ))}
    </View>
  )
}

export default React.memo(SafeFooter)
