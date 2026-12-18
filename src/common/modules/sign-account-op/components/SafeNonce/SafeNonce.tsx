import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Keyboard, Pressable, View, ViewStyle } from 'react-native'

import { isSafeRejectionCall } from '@ambire-common/libs/accountOp/accountOp'
import NetworkIcon from '@common/components/NetworkIcon'
import NumberInput from '@common/components/NumberInput'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_MI, SPACING_SM } from '@common/styles/spacings'
import {
  BORDER_RADIUS_CARD,
  BORDER_RADIUS_PLAIN_CARD,
  getPillRadius
} from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import { getQueuedSafeNonces, isValidSafeNonce } from './helpers'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const getNonce = (safeTxNonce: string | undefined, accountOpNonce: bigint | null) =>
  safeTxNonce === undefined ? (accountOpNonce ?? 0n) : BigInt(safeTxNonce)

interface Props {
  withNetwork?: boolean
}

const selectAccountStates = (state: AllControllersMappingType['AccountsController']) =>
  state.accountStates
const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks
const selectUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.userRequests

const SafeNonce = ({ withNetwork = false }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: signAccountOpState, dispatch } = useController('SignAccountOpController')
  const { state: accountStates } = useController('AccountsController', selectAccountStates)
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: userRequests } = useController('RequestsController', selectUserRequests)
  const fromRequestId = signAccountOpState?.fromRequestId

  // Nonces already used by every OTHER queued Safe request for this account/chain. Computed
  // straight from already-loaded UI state (userRequests), independent of the current request's
  // own committed nonce - which lags a dispatch -> background -> emitUpdate round trip.
  const queuedSafeNonces = useMemo(() => {
    if (!signAccountOpState) return []

    const { accountOp } = signAccountOpState

    return getQueuedSafeNonces(
      userRequests,
      fromRequestId,
      accountOp.accountAddr,
      accountOp.chainId
    )
  }, [fromRequestId, signAccountOpState, userRequests])

  const nonce = useMemo(
    () =>
      getNonce(
        signAccountOpState?.accountOp.safeTx?.nonce,
        signAccountOpState?.accountOp.nonce || null
      ),
    [signAccountOpState?.accountOp.nonce, signAccountOpState?.accountOp.safeTx?.nonce]
  )
  const latestNonce = useMemo(() => {
    if (!signAccountOpState) return undefined

    return accountStates[signAccountOpState.accountOp.accountAddr]?.[
      signAccountOpState.accountOp.chainId.toString()
    ]?.nonce
  }, [accountStates, signAccountOpState])
  const network = useMemo(
    () => networks.find(({ chainId }) => chainId === signAccountOpState?.accountOp.chainId),
    [networks, signAccountOpState?.accountOp.chainId]
  )
  const nonceString = nonce.toString()
  // What the user typed, shown while the nonce is still `sourceNonce`. A typed nonce that gets
  // set is keyed to itself, so any later change of the nonce (e.g. by Replace pending, back to
  // the nonce it was typed over) shows the new nonce instead of the typed one
  const [draftNonceState, setDraftNonceState] = useState({
    fromRequestId,
    sourceNonce: nonceString,
    value: nonceString
  })
  const isDraftForCurrentNonce =
    draftNonceState.fromRequestId === fromRequestId && draftNonceState.sourceNonce === nonceString
  const draftNonce = isDraftForCurrentNonce ? draftNonceState.value : nonceString
  // A cancellation must stay at the exact nonce of the transaction it's meant to replace.
  const isCancellation = signAccountOpState
    ? isSafeRejectionCall(
        signAccountOpState.accountOp.calls,
        signAccountOpState.accountOp.accountAddr
      )
    : false
  const canEdit =
    !signAccountOpState?.isSignInProgress &&
    !signAccountOpState?.accountOp.signed?.length &&
    !signAccountOpState?.accountOp.safeTx?.confirmations?.length &&
    !isCancellation
  const hasNetworkLayout = isMobile || withNetwork
  const isDraftValid = isValidSafeNonce(draftNonce, latestNonce)
  const isDraftBelowLatestNonce =
    latestNonce !== undefined && isValidSafeNonce(draftNonce) && BigInt(draftNonce) < latestNonce

  const validationMessage = useMemo(() => {
    if (isDraftBelowLatestNonce) {
      return t('The nonce must be at least {{nonce}}.', { nonce: latestNonce?.toString() })
    }

    if (!isDraftValid) return t('Enter a valid whole number.')

    return ''
  }, [isDraftBelowLatestNonce, isDraftValid, latestNonce, t])

  const handleNonceChange = useCallback(
    (value: string) => {
      const isValid = isValidSafeNonce(value, latestNonce)
      setDraftNonceState({ fromRequestId, sourceNonce: isValid ? value : nonceString, value })
      if (!isValid) return

      dispatch({
        type: 'method',
        params: {
          method: 'setSafeNonce',
          args: [BigInt(value)]
        }
      })
    },
    [dispatch, fromRequestId, latestNonce, nonceString]
  )

  // The message bubble only pops up while the nonce input is focused, like a tooltip.
  // Closing is driven by an outside click rather than the input's onBlur, so pressing the
  // bubble's own action (which would otherwise blur the input first) doesn't race it shut -
  // same pattern used by the Recipient/Select dropdowns (see useSelect.ts).
  const [isNonceInputFocused, setIsNonceInputFocused] = useState(false)
  const containerRef = useRef<View>(null)
  const handleNonceInputFocus = useCallback(() => setIsNonceInputFocused(true), [])
  // Mobile has no outside-click concept, so onBlur is the only dismiss signal there. Web
  // ignores it and keeps using the outside-click effect below, for the race-avoidance
  // reason explained above.
  const handleNonceInputBlur = useCallback(() => {
    if (isWeb) return
    setIsNonceInputFocused(false)
  }, [])

  useEffect(() => {
    if (!isWeb || !isNonceInputFocused) return undefined

    const handleClickOutside = (event: MouseEvent) => {
      const node = containerRef.current as unknown as HTMLElement | null
      if (node && !node.contains(event.target as Node)) setIsNonceInputFocused(false)
    }

    document.addEventListener('mousedown', handleClickOutside, { passive: true })
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isNonceInputFocused])

  // Compares the raw keystroke (draftNonce) against the already-loaded nonces above, so the
  // bubble reacts the instant the value becomes a conflict - the same way the "too low"
  // validationMessage above reacts instantly against the already-loaded latestNonce.
  const nonceConflict = useMemo(() => {
    if (!isDraftValid || !queuedSafeNonces.length) return null

    const draftNonceBig = BigInt(draftNonce)
    const highestQueuedNonce = queuedSafeNonces.reduce((highestNonce, queuedNonce) =>
      queuedNonce > highestNonce ? queuedNonce : highestNonce
    )
    const nextFreeNonce = highestQueuedNonce + 1n

    // The typed nonce is already occupied by another queued Safe request.
    if (queuedSafeNonces.includes(draftNonceBig)) {
      return { kind: 'taken' as const, nextNonce: nextFreeNonce }
    }

    // The typed nonce skips over a still-free nonce right after the queue, leaving a gap.
    if (draftNonceBig > nextFreeNonce) {
      return { kind: 'gap' as const, nextNonce: nextFreeNonce }
    }

    return null
  }, [draftNonce, isDraftValid, queuedSafeNonces])

  const handleUseNextAvailableNonce = useCallback(() => {
    if (!nonceConflict) return

    // Unfocusing hides the bubble immediately, without waiting on the
    // dispatch -> background -> emitUpdate round trip to clear the conflict.
    setIsNonceInputFocused(false)
    // setIsNonceInputFocused only hides our own bubble state - it doesn't blur the actual
    // native input, so the keyboard would otherwise stay open after picking a nonce.
    if (isMobile) Keyboard.dismiss()
    setDraftNonceState({
      fromRequestId,
      sourceNonce: nonceConflict.nextNonce.toString(),
      value: nonceConflict.nextNonce.toString()
    })
    dispatch({
      type: 'method',
      params: {
        method: 'setSafeNonce',
        args: [nonceConflict.nextNonce]
      }
    })
  }, [dispatch, fromRequestId, nonceConflict])

  // Small floating card styled like the app's real Tooltip (Tooltip.web.tsx), so the
  // conflict reads as an Ambire tooltip popup rather than a one-off alert card. The
  // "too low" validation error is shown separately, as plain text under the input.
  const nonceConflictBubble = useMemo(() => {
    if (!canEdit || !isNonceInputFocused || !nonceConflict) return null

    return (
      <Pressable onPress={handleUseNextAvailableNonce}>
        <View style={{ position: 'relative' }}>
          {/* Small diamond acting as the tooltip's pointer arrow. On mobile the bubble renders
          below the input instead of above it (there's no scroll room above, since SafeNonce
          sits at the top of the screen), so the arrow points up at it instead of down. */}
          <View
            style={[
              {
                position: 'absolute',
                right: 24,
                width: 10,
                height: 10,
                backgroundColor: theme.tertiaryBackground,
                borderColor: theme.secondaryBorder,
                transform: [{ rotate: '45deg' }]
              },
              isMobile
                ? { top: -5, borderTopWidth: 1, borderLeftWidth: 1 }
                : { bottom: -5, borderBottomWidth: 1, borderRightWidth: 1 }
            ]}
          />
          <View
            style={[
              // Padded like an inline notice
              spacings.ph,
              spacings.pvSm,
              {
                width: nonceConflict.kind === 'taken' ? 280 : 270,
                borderRadius: BORDER_RADIUS_PLAIN_CARD,
                borderWidth: 1,
                borderColor: theme.secondaryBorder,
                backgroundColor: theme.tertiaryBackground,
                shadowColor: theme.shadowPrimary,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 1,
                shadowRadius: 8,
                elevation: 8
              }
            ]}
          >
            <Text fontSize={14} appearance="secondaryText">
              {nonceConflict.kind === 'taken'
                ? t('A pending transaction already uses this nonce.')
                : t('Latest free pending nonce is lower.')}{' '}
              <Text fontSize={14} appearance="linkText" underline>
                {t('You can use nonce {{nextNonce}}', {
                  nextNonce: nonceConflict.nextNonce.toString()
                })}
              </Text>
            </Text>
          </View>
        </View>
      </Pressable>
    )
  }, [canEdit, handleUseNextAvailableNonce, isNonceInputFocused, nonceConflict, t, theme])

  const nonceInput = useMemo(
    () => (
      <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyEnd, flexbox.flex1]}>
        <NumberInput
          value={canEdit ? draftNonce : nonce.toString()}
          onChangeText={handleNonceChange}
          onFocus={handleNonceInputFocus}
          onBlur={handleNonceInputBlur}
          precision={0}
          disabled={!canEdit}
          containerStyle={[
            spacings.mb0 as ViewStyle,
            hasNetworkLayout ? flexbox.flex1 : { width: 80 }
          ]}
          inputWrapperStyle={{
            height: hasNetworkLayout ? 30 : 32,
            borderRadius: getPillRadius(hasNetworkLayout ? 30 : 32),
            ...(canEdit && !!validationMessage ? { borderColor: theme.errorDecorative } : {})
          }}
          inputStyle={[spacings.phTy as ViewStyle, { height: 30 }]}
          nativeInputStyle={{
            color: theme.primaryText,
            fontSize: hasNetworkLayout ? 16 : 14,
            textAlign: 'center'
          }}
          backgroundColor={theme.tertiaryBackground}
        />
      </View>
    ),
    [
      canEdit,
      draftNonce,
      handleNonceChange,
      handleNonceInputBlur,
      handleNonceInputFocus,
      hasNetworkLayout,
      nonce,
      theme,
      validationMessage
    ]
  )

  if (
    !signAccountOpState?.account.safeCreation ||
    !!signAccountOpState?.accountOp.meta?.isSafeDeploy
  )
    return null

  return !hasNetworkLayout ? (
    <View ref={containerRef} style={{ width: 165, height: 40 }}>
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          spacings.phSm,
          {
            height: 40,
            borderRadius: getPillRadius(40),
            borderWidth: 1,
            borderColor: theme.primaryBorder
          }
        ]}
      >
        <Text fontSize={14} appearance="secondaryText">
          {t('Nonce')}
        </Text>
        <View style={[flexbox.flex1, spacings.mlTy]}>{nonceInput}</View>
      </View>
      {canEdit && !!validationMessage && (
        <Text
          fontSize={10}
          appearance="errorText"
          numberOfLines={1}
          style={{ position: 'absolute', top: 42, right: 0, textAlign: 'right' }}
        >
          {validationMessage}
        </Text>
      )}
      {!!nonceConflictBubble && (
        <View
          style={{ position: 'absolute', bottom: '100%', right: -40, marginBottom: 8, zIndex: 10 }}
        >
          {nonceConflictBubble}
        </View>
      )}
    </View>
  ) : (
    <View
      ref={containerRef}
      style={[
        flexbox.directionRow,
        flexbox.alignStart,
        spacings.pvSm,
        spacings.ph,
        spacings.mbSm,
        {
          borderRadius: BORDER_RADIUS_CARD,
          borderWidth: 1,
          borderColor: theme.primaryBorder
        }
      ]}
    >
      {/* 12 on both sides of the line */}
      <View style={[flexbox.flex1, spacings.prSm]}>
        <Text fontSize={12} appearance="secondaryText">
          {t('Network')}
        </Text>
        {/* Same height as the nonce input so both values are centered with one another */}
        <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mtMi, { height: 32 }]}>
          <NetworkIcon id={signAccountOpState.accountOp.chainId.toString()} size={20} scale={1} />
          <Text
            fontSize={16}
            weight="medium"
            numberOfLines={1}
            style={[spacings.mlSm, { flexShrink: 1 }]}
          >
            {network?.name || t('Unknown network')}
          </Text>
        </View>
      </View>
      {/* Negative vertical margin cancels the card padding so the line spans edge to edge */}
      <View
        style={{
          width: 1,
          alignSelf: 'stretch',
          marginVertical: -SPACING_SM,
          backgroundColor: theme.primaryBorder
        }}
      />
      <View style={[flexbox.flex1, spacings.plSm, { position: 'relative' }]}>
        <Text fontSize={12} appearance="secondaryText">
          {t('Nonce')}
        </Text>
        <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mtMi, { width: '100%' }]}>
          {nonceInput}
        </View>
        {canEdit && !!validationMessage && (
          <Text
            fontSize={10}
            appearance="errorText"
            numberOfLines={1}
            style={{
              position: 'absolute',
              top: 48 + SPACING_MI,
              right: 0,
              width: 200,
              textAlign: 'right'
            }}
          >
            {validationMessage}
          </Text>
        )}
        {!!nonceConflictBubble && (
          <View
            style={[
              // Aligned with this container's right edge (rather than overhanging it) so the
              // bubble stays within the screen bounds instead of running off the right side.
              { position: 'absolute', right: 0, zIndex: 10 },
              // On mobile the bubble renders below the input instead of above it, because
              // this component sits at the top of the screen's ScrollView, leaving no
              // scroll room above it for an upward-opening bubble to be visible in.
              isMobile ? { top: '100%', marginTop: 8 } : { bottom: '100%', marginBottom: 8 }
            ]}
          >
            {nonceConflictBubble}
          </View>
        )}
      </View>
    </View>
  )
}

export default React.memo(SafeNonce)
