import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleProp, View, ViewStyle } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import { BUTTON_HEIGHT, Props as ButtonProps } from '@common/components/Button'
import GlassView from '@common/components/GlassView'
import Spinner from '@common/components/Spinner'
import useCompactLayout from '@common/hooks/useCompactLayout'
import RejectRequestButton from '@common/modules/action-requests/components/RejectRequestButton'
import SafeOwners from '@common/modules/sign-account-op/components/SafeOwners'
import spacings, { SPACING, SPACING_TY } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import SafeSignButton from './SafeSignButton'

// Concentric with the 50 buttons 16 in from its bottom corners (25 + 16)
const FOOTER_RADIUS = getPillRadius(BUTTON_HEIGHT) + SPACING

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
  const { isCompactLayout } = useCompactLayout()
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

  if (isCompactLayout) {
    return (
      <View style={[spacings.ptSm, spacings.phSm, spacings.pbMd]}>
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
            style={spacings.mb}
          />
        )}
        {threshold === 0 && rejectButton({ size: 'large' })}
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

  return (
    <View
      style={[isSingle || threshold === 0 ? flexbox.alignCenter : '', spacings.pb, spacings.ph]}
    >
      <GlassView
        borderRadius={FOOTER_RADIUS}
        cssStyle={{ flexDirection: 'column', paddingBottom: SPACING }}
      >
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
            style={{ ...spacings.ptLg, ...spacings.ph }}
          />
        )}
        {threshold === 0 && (
          <View style={[flexbox.directionRow, flexbox.justifyCenter, spacings.pt, spacings.ph]}>
            {rejectButton({ size: 'large', style: [{ maxWidth: 'auto' }] })}
          </View>
        )}
        {threshold > 0 && isSingle ? (
          <View style={[flexbox.directionRow, flexbox.justifyCenter, spacings.pt, spacings.ph]}>
            <View style={[flexbox.directionRow]}>
              {rejectButton({ size: 'large', style: [{ maxWidth: 'auto' }] })}
              {signButton([{ maxWidth: 'auto' }, spacings.ml])}
            </View>
          </View>
        ) : threshold > 0 ? (
          <View style={[flexbox.directionRow, flexbox.justifyCenter, spacings.pt, spacings.ph]}>
            {threshold > signed.length ? (
              <View style={[flexbox.directionRow, flexbox.justifySpaceBetween, { width: '100%' }]}>
                {rejectButton({ size: 'large', style: [{ maxWidth: 'auto' }] })}
                {signButton({ maxWidth: 'auto' })}
              </View>
            ) : (
              <Spinner
                style={{
                  width: 28,
                  height: 28,
                  marginTop: 14,
                  marginBottom: 14
                }}
              />
            )}
          </View>
        ) : null}
      </GlassView>
    </View>
  )
}

export default React.memo(SafeFooter)
