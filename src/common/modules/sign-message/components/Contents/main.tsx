import React, { Dispatch, SetStateAction, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, View } from 'react-native'

import { QrRequest } from '@ambire-common/interfaces/keystore'
import { IrMessage } from '@ambire-common/libs/humanizer/interfaces'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Alert from '@common/components/Alert'
import ExpandableCard from '@common/components/ExpandableCard'
import HumanizedVisualization, {
  hasVisualizationContent
} from '@common/components/HumanizedVisualization'
import Label from '@common/components/Label'
import NetworkBadge from '@common/components/NetworkBadge'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useResponsiveActionWindow from '@common/hooks/useResponsiveActionWindow'
import useTheme from '@common/hooks/useTheme'
import HardwareWalletSigningModal from '@common/modules/hardware-wallets/components/HardwareWalletSigningModal'
import LedgerConnectModal from '@common/modules/hardware-wallets/components/LedgerConnectModal'
import { QrSigningStep } from '@common/modules/hardware-wallets/qr/types'
import QrSigningFlowScreen from '@common/modules/hardware-wallets/screens/QrSigningFlowScreen'
import SafeEip712Data from '@common/modules/sign-account-op/components/SafeEip712Data'
import SafetyChecksBanner from '@common/modules/sign-account-op/components/SafetyChecksBanner'
import StructuredTypedMessageContent from '@common/modules/sign-message/components/Contents/StructuredTypedMessageContent'
import MessageContentLayout from '@common/modules/sign-message/components/Contents/MessageContentLayout'
import FallbackVisualization from '@common/modules/sign-message/components/FallbackVisualization'
import Info from '@common/modules/sign-message/components/Info'
import spacings, { SPACING_LG, SPACING_MD, SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import type { MessageContentLayoutProps } from './MessageContentLayout'
import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  shouldDisplayLedgerConnectModal: boolean
  isLedgerConnected: boolean
  handleDismissLedgerConnectModal: () => void
  hasReachedBottom: boolean | null
  setHasReachedBottom: Dispatch<SetStateAction<boolean | null>>
  shouldDisplayEIP1271Warning: boolean
  isSafeNotDeployed: boolean
  currentRequest: QrRequest | null
  signingStep: QrSigningStep
  handleOnContinue: () => void
  handleSubmitSignatureResponse: (payload: string | Uint8Array) => void
  handleQrSigningFlowOnRejectPressed: () => void
  handleQrSigningFlowOnBackPressed: () => void
  humanizedMessage?: IrMessage
  isHumanizing: boolean
}

const Container = ({
  children,
  withScroll,
  nativeScrollViewProps
}: {
  children: React.ReactNode
  withScroll?: boolean
  nativeScrollViewProps?: MessageContentLayoutProps['nativeScrollViewProps']
}) => (
  <MessageContentLayout
    webStyle={spacings.mbLg}
    withScroll={withScroll}
    nativeScrollViewProps={nativeScrollViewProps}
  >
    {children}
  </MessageContentLayout>
)

const isCloseToBottom = ({ layoutMeasurement, contentOffset, contentSize }: NativeScrollEvent) => {
  const paddingToBottom = 40
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom
}

// On mobile the message box doesn't scroll by itself (no nested scrolls), so the screen's
// scroll view drives the "read to the bottom" gate instead
const noopSetHasReachedBottom = () => {}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const Main = ({
  shouldDisplayLedgerConnectModal,
  isLedgerConnected,
  handleDismissLedgerConnectModal,
  hasReachedBottom,
  setHasReachedBottom,
  shouldDisplayEIP1271Warning,
  isSafeNotDeployed,
  currentRequest,
  signingStep,
  handleOnContinue,
  handleSubmitSignatureResponse,
  handleQrSigningFlowOnRejectPressed,
  handleQrSigningFlowOnBackPressed,
  humanizedMessage,
  isHumanizing
}: Props) => {
  const { isNarrowWebLayout } = useCompactLayout()
  const { t } = useTranslation()
  const { state: signMessageState, dispatch: signMessageDispatch } =
    useController('SignMessageController')
  const signStatus = signMessageState.statuses.sign
  const { styles, theme } = useTheme(getStyles)
  const { responsiveSizeMultiplier } = useResponsiveActionWindow()

  const { state: networks } = useController('NetworksController', selectNetworks)
  const network = useMemo(
    () =>
      networks.find((n) => {
        return signMessageState.messageToSign?.content.kind === 'typedMessage' &&
          signMessageState.messageToSign?.content.domain.chainId
          ? BigInt(n.chainId) === BigInt(signMessageState.messageToSign?.content.domain.chainId)
          : n.chainId === signMessageState.messageToSign?.chainId
      }),
    [networks, signMessageState.messageToSign]
  )
  const visualizeHumanized = useMemo(
    () =>
      !!(
        hasVisualizationContent(humanizedMessage?.fullVisualization) &&
        network &&
        signMessageState.messageToSign?.content.kind
      ),
    [network, humanizedMessage, signMessageState.messageToSign?.content?.kind]
  )
  // A typed message visualization with rows (from an ERC-7730 descriptor or a humanizer module)
  // gets the card with its own parsed and raw tabs
  const typedMessageVisualizationWithRows = humanizedMessage?.fullVisualization?.fields.length
    ? humanizedMessage.fullVisualization
    : undefined
  const shouldUseTypedMessageCard =
    signMessageState.messageToSign?.content.kind === 'typedMessage' &&
    !!typedMessageVisualizationWithRows
  const messageVisualizationMode = isHumanizing
    ? 'humanizing'
    : visualizeHumanized
      ? 'humanized'
      : 'fallback'
  const messageVisualizationKey = `${signMessageState.messageToSign?.fromRequestId}-${messageVisualizationMode}`

  const [scrollViewHeight, setScrollViewHeight] = useState(0)
  const [scrollContentHeight, setScrollContentHeight] = useState(0)

  useEffect(() => {
    if (!isMobile || hasReachedBottom || !scrollViewHeight || !scrollContentHeight) return
    setHasReachedBottom(scrollContentHeight <= scrollViewHeight)
  }, [hasReachedBottom, scrollViewHeight, scrollContentHeight, setHasReachedBottom])

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (hasReachedBottom || !isCloseToBottom(event.nativeEvent)) return
      setHasReachedBottom(true)
    },
    [hasReachedBottom, setHasReachedBottom]
  )
  const nativeScrollViewProps = useMemo(
    () =>
      isMobile
        ? {
            onScroll: handleScroll,
            onLayout: (event: LayoutChangeEvent) =>
              setScrollViewHeight(event.nativeEvent.layout.height),
            onContentSizeChange: (_: number, height: number) => setScrollContentHeight(height)
          }
        : undefined,
    [handleScroll]
  )

  const messageTypeBadge = isWeb ? (
    <View style={styles.kindOfMessage}>
      <Text fontSize={12} color={theme.infoText} numberOfLines={1}>
        {signMessageState.messageToSign?.content.kind === 'typedMessage' && t('EIP-712')}
        {signMessageState.messageToSign?.content.kind === 'message' && t('Standard')}
        {signMessageState.messageToSign?.content.kind === 'authorization-7702' &&
          t('EIP-7702')}{' '}
        {t('Type')}
      </Text>
    </View>
  ) : null

  return (
    <Container
      withScroll={shouldUseTypedMessageCard || isMobile}
      nativeScrollViewProps={nativeScrollViewProps}
    >
      {isNarrowWebLayout ? (
        // Like on mobile - the network next to the title and the message type below them
        <View style={{ marginBottom: SPACING_MD * responsiveSizeMultiplier }}>
          <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifySpaceBetween]}>
            {/* Same size as the titles of the other request screens */}
            <Text weight="medium" fontSize={20 * responsiveSizeMultiplier} style={spacings.mrSm}>
              {t('Sign message')}
            </Text>
            <NetworkBadge
              chainId={signMessageState.messageToSign?.chainId}
              responsiveSizeMultiplier={responsiveSizeMultiplier}
              withOnPrefix
            />
          </View>
          <View style={[flexbox.alignStart, spacings.mtTy]}>{messageTypeBadge}</View>
        </View>
      ) : (
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            flexbox.justifySpaceBetween,
            {
              marginBottom: SPACING_MD * responsiveSizeMultiplier
            }
          ]}
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            <Text
              weight="medium"
              fontSize={isMobile ? 20 : 24 * responsiveSizeMultiplier}
              style={[spacings.mrSm]}
            >
              {t('Sign message')}
            </Text>
            {messageTypeBadge}
          </View>
          <NetworkBadge
            chainId={signMessageState.messageToSign?.chainId}
            responsiveSizeMultiplier={responsiveSizeMultiplier}
            withOnPrefix
          />
          {/* @TODO: Replace with Badge; add size prop to badge; add tooltip  */}
        </View>
      )}
      {isMobile && (
        <View style={[flexbox.alignStart, { height: 24, marginBottom: -24 }]}>
          <View style={[styles.kindOfMessage, { transform: [{ translateY: -18 }] }]}>
            <Text fontSize={12} color={theme.infoText} numberOfLines={1}>
              {signMessageState.messageToSign?.content.kind === 'typedMessage' && t('EIP-712')}
              {signMessageState.messageToSign?.content.kind === 'message' && t('Standard')}
              {signMessageState.messageToSign?.content.kind === 'authorization-7702' &&
                t('EIP-7702')}{' '}
              {t('Type')}
            </Text>
          </View>
        </View>
      )}
      {!!signMessageState.banners?.length && (
        // On mobile the message type badge above takes no layout space, so the banners clear it
        <View style={[isMobile && spacings.mt, spacings.mbLg]}>
          {signMessageState.banners.map((banner) => (
            <SafetyChecksBanner
              key={banner.id}
              type={banner.type}
              title={banner.title}
              text={banner.text}
              secondaryText={banner.secondaryText}
              trustableDappUrls={banner.trustableDappUrls}
              style={spacings.mbTy}
            />
          ))}
        </View>
      )}
      <View style={styles.container}>
        <View
          style={{
            marginBottom: SPACING_LG * responsiveSizeMultiplier
          }}
        >
          <Info />
          {shouldDisplayEIP1271Warning && (
            <Alert
              type="error"
              size="sm"
              style={spacings.mt}
              title="This app has been flagged to not support Smart Account signatures."
              text="If you encounter issues, please use an EOA account and contact the app to resolve this."
            />
          )}
          {isSafeNotDeployed && (
            <Alert
              type="error"
              title={t(
                "Your Safe account isn't active on this network yet. Confirm its activation request first, then you can sign this message."
              )}
              style={spacings.mt}
            />
          )}
        </View>
        <View style={flexbox.flex1} testID="sign-message-content">
          <ExpandableCard
            key={messageVisualizationKey}
            enableToggleExpand={visualizeHumanized && !shouldUseTypedMessageCard}
            hasArrow={
              shouldUseTypedMessageCard
                ? false
                : !humanizedMessage?.canHideDropdownArrow && visualizeHumanized
            }
            isInitiallyExpanded={!visualizeHumanized && !isHumanizing}
            style={{
              marginBottom: SPACING_TY * responsiveSizeMultiplier,
              backgroundColor: theme.secondaryBackground,
              // The compact layout would otherwise stretch the expanded card to the footer
              flexGrow: 0,
              ...(humanizedMessage?.warnings?.length ? styles.warningContainer : {})
            }}
            content={() =>
              isHumanizing ? (
                <View style={flexbox.flex1}>
                  <Spinner />
                </View>
              ) : shouldUseTypedMessageCard && typedMessageVisualizationWithRows ? (
                <StructuredTypedMessageContent
                  data={typedMessageVisualizationWithRows}
                  chainId={network?.chainId || signMessageState.messageToSign?.chainId || 1n}
                  responsiveSizeMultiplier={responsiveSizeMultiplier}
                  messageContent={signMessageState.messageToSign?.content}
                  warnings={humanizedMessage?.warnings}
                  addressesStatus={signMessageState.addressesStatus}
                />
              ) : visualizeHumanized &&
                // @TODO: Duplicate check. For some reason ts throws an error if we don't do this
                humanizedMessage?.fullVisualization &&
                signMessageState.messageToSign?.content.kind ? (
                <HumanizedVisualization
                  data={humanizedMessage.fullVisualization}
                  chainId={network?.chainId || 1n}
                  sizeMultiplierSize={responsiveSizeMultiplier}
                  textSize={14}
                />
              ) : (
                <>
                  <View
                    style={{
                      marginRight: SPACING_TY * responsiveSizeMultiplier
                    }}
                  >
                    <WarningIcon
                      width={24 * responsiveSizeMultiplier}
                      height={24 * responsiveSizeMultiplier}
                      color={theme.warningText}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text fontSize={14 * responsiveSizeMultiplier} appearance="warningText">
                      <Text
                        fontSize={14 * responsiveSizeMultiplier}
                        appearance="warningText"
                        weight="semiBold"
                        style={{ flex: 1 }}
                      >
                        {t('Warning: ')}
                      </Text>
                      {t('No "clear sign" translation for this message. Please read it carefully!')}
                    </Text>
                  </View>
                </>
              )
            }
            expandedContent={
              shouldUseTypedMessageCard ? undefined : (
                <FallbackVisualization
                  setHasReachedBottom={isMobile ? noopSetHasReachedBottom : setHasReachedBottom}
                  hasReachedBottom={!!hasReachedBottom}
                  messageToSign={signMessageState.messageToSign}
                  humanizedMessage={humanizedMessage}
                  addressesStatus={signMessageState.addressesStatus}
                  responsiveSizeMultiplier={responsiveSizeMultiplier}
                  withScrollDownArrow={!isMobile}
                  disableScroll={isMobile}
                  // ExpandableCard's expanded slot has no height of its own, so without a cap the
                  // ScrollView just grows to fit the message instead of scrolling internally.
                  fillAvailableHeight={!isMobile}
                  // The screen scrolls on mobile, so the box just fits the message
                  containerStyle={isMobile ? { minHeight: 0 } : undefined}
                />
              )
            }
          >
            {!shouldUseTypedMessageCard &&
              humanizedMessage?.warnings?.map((warning) => {
                return (
                  <Label
                    size="md"
                    key={warning.content}
                    text={warning.content}
                    type="warning"
                    style={spacings.mlMd}
                  />
                )
              })}
          </ExpandableCard>
          <SafeEip712Data
            accountAddr={signMessageState.messageToSign?.accountAddr}
            chainId={signMessageState.messageToSign?.chainId}
            safeEip712Data={signMessageState.safeEip712Data}
          />
        </View>
        {signMessageState.signer &&
          signMessageState.signer.key.type !== 'internal' &&
          signMessageState.signer.key.type !== 'qr' &&
          // NFC cards drive their own tap/PIN modal, mounted globally
          signMessageState.signer.key.type !== 'nfc' && (
            <HardwareWalletSigningModal
              keyType={signMessageState.signer.key.type}
              isVisible={signStatus === 'LOADING'}
              cancelReq={() => {
                signMessageDispatch({
                  type: 'method',
                  params: {
                    method: 'cancelSignReq',
                    args: []
                  }
                })
              }}
              signingRequest={signMessageState.hardwareWalletSigningRequest}
            />
          )}
        {shouldDisplayLedgerConnectModal && (
          <LedgerConnectModal
            isVisible={!isLedgerConnected}
            handleOnConnect={handleDismissLedgerConnectModal}
            handleClose={handleDismissLedgerConnectModal}
            displayOptionToAuthorize={false}
          />
        )}
        {signMessageState.signer &&
          signMessageState.signer.key.type === 'qr' &&
          currentRequest &&
          signingStep !== 'idle' && (
            <QrSigningFlowScreen
              isVisible={true}
              onContinue={handleOnContinue}
              currentRequest={currentRequest}
              signingStep={signingStep}
              signingRequest={signMessageState.hardwareWalletSigningRequest}
              submitSignatureResponse={handleSubmitSignatureResponse}
              onReject={handleQrSigningFlowOnRejectPressed}
              handleQrSigningFlowOnBackPressed={handleQrSigningFlowOnBackPressed}
            />
          )}
      </View>
    </Container>
  )
}

export default React.memo(Main)
