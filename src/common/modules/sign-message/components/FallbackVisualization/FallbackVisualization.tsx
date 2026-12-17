import { isHexString } from 'ethers'
import { FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ColorValue,
  GestureResponderEvent,
  NativeScrollEvent,
  Pressable,
  ScrollView,
  StyleProp,
  View,
  ViewStyle
} from 'react-native'

import { Hex } from '@ambire-common/interfaces/hex'
import { ISignMessageController } from '@ambire-common/interfaces/signMessage'
import { IrMessage } from '@ambire-common/libs/humanizer/interfaces'
import { stringify } from '@ambire-common/libs/richJson/richJson'
import { isValidAddress } from '@ambire-common/services/address'
import WarningFilledIcon from '@common/assets/svg/WarningFilledIcon'
import CopyText from '@common/components/CopyText'
import HumanizedVisualization from '@common/components/HumanizedVisualization'
import HumanizerAddress from '@common/components/HumanizerAddress'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import AnimatedDownArrow from '@common/modules/account-picker/components/AccountsOnPageList/AnimatedDownArrow'
import RawTypedMessage from '@common/modules/sign-message/components/RawTypedMessage'
import spacings, { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { getMessageAsText, simplifyTypedMessage } from '@common/utils/messageToString'

import {
  getEip712IntegerFieldNames,
  getParsedMessageValue,
  isParsedMessageValueShortened
} from './helpers'
import getStyles from './styles'

const isCloseToBottom = ({ layoutMeasurement, contentOffset, contentSize }: NativeScrollEvent) => {
  const paddingToBottom = 40
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom
}

// Rough allowance for whatever sits below the card (footer buttons, warnings) when it isn't
// measurable from here - keeps the card from reaching all the way to the window edge.
const FILL_AVAILABLE_HEIGHT_BOTTOM_RESERVE = 140
const FILL_AVAILABLE_HEIGHT_MIN = 200

type MessageItem = {
  value: string
  type: string
  n: number
  path: string
  isArrayItem?: boolean
}

type ParsedMessageRow = MessageItem & {
  label: string
  componentToReturn: React.ReactNode
}

const getRowLabel = (path: string, fallback: string) => {
  const lastPathPart = path.split('.').filter(Boolean).pop()

  return lastPathPart || fallback
}

const useParsedMessageRows = (
  message: unknown,
  chainId: bigint,
  responsiveSizeMultiplier: number,
  t: (key: string) => string,
  withRegularParsedText: boolean,
  addressesStatus?: ISignMessageController['addressesStatus']
): ParsedMessageRow[] => {
  return useMemo(() => {
    if (!message) return []

    return simplifyTypedMessage(message)
      .filter((i: MessageItem) => i.type === 'value')
      .map((i: MessageItem) => {
        let componentToReturn: React.ReactNode = i.value
        const valueAsString = String(i.value)

        const isProbablyADateWIthinRange =
          parseInt(valueAsString, 10) * 1000 > new Date('01/01/2000').getTime() &&
          parseInt(valueAsString, 10) * 1000 < new Date('01/01/2100').getTime()
        const isInfiniteAmount = parseInt(valueAsString, 10)?.toString(16) === '1'.padEnd(65, '0')

        if (isValidAddress(valueAsString))
          componentToReturn = (
            <HumanizerAddress
              chainId={BigInt(chainId)}
              address={valueAsString}
              fontSize={14 * responsiveSizeMultiplier}
              weight={withRegularParsedText ? 'regular' : undefined}
              actionsMode="inline"
              verification={addressesStatus?.[valueAsString.toLowerCase()]}
            />
          )
        else if (isProbablyADateWIthinRange)
          componentToReturn = new Date(parseInt(valueAsString, 10) * 1000).toUTCString()
        else if (isInfiniteAmount)
          componentToReturn = (
            <View style={[flexbox.directionRow, flexbox.alignCenter]}>
              <Text
                fontSize={16 * responsiveSizeMultiplier}
                weight={withRegularParsedText ? 'regular' : 'semiBold'}
                style={[spacings.mrTy]}
              >
                {t('Infinite amount')}
              </Text>
              <WarningFilledIcon
                width={16 * responsiveSizeMultiplier}
                height={16 * responsiveSizeMultiplier}
              />
            </View>
          )

        return {
          ...i,
          label: getRowLabel(i.path, valueAsString),
          componentToReturn
        }
      })
  }, [message, chainId, responsiveSizeMultiplier, t, withRegularParsedText, addressesStatus])
}

type ActiveTab = 'parsed' | 'raw'

const FallbackVisualization: FC<{
  messageToSign: ISignMessageController['messageToSign']
  humanizedMessage?: IrMessage
  /** The scam check result of each address in the message. The flagged ones are shown in red */
  addressesStatus?: ISignMessageController['addressesStatus']
  setHasReachedBottom: (hasReachedBottom: boolean) => void
  hasReachedBottom: boolean
  responsiveSizeMultiplier?: number
  withScrollDownArrow?: boolean
  rawOnly?: boolean
  scrollEnabled?: boolean
  withCompactDataRow?: boolean
  withTwoColumnDataRow?: boolean
  withDecimalIntegerRows?: boolean
  withRegularParsedText?: boolean
  parsedValueMaxLength?: number
  disableScroll?: boolean
  hideTabs?: boolean
  containerStyle?: StyleProp<ViewStyle>
  separatorColor?: ColorValue
  /**
   * Caps the card's height to whatever room is actually left below it in the viewport,
   * measured at runtime (varies by screen/window size), so its ScrollView has something
   * real to overflow against instead of growing to fit the message.
   */
  fillAvailableHeight?: boolean
}> = ({
  messageToSign,
  humanizedMessage,
  addressesStatus,
  setHasReachedBottom,
  hasReachedBottom,
  responsiveSizeMultiplier = 1,
  withScrollDownArrow = false,
  rawOnly = false,
  scrollEnabled = true,
  withCompactDataRow = false,
  withTwoColumnDataRow = false,
  withDecimalIntegerRows = false,
  withRegularParsedText = false,
  parsedValueMaxLength,
  disableScroll = false,
  hideTabs = false,
  containerStyle,
  separatorColor,
  fillAvailableHeight = false
}) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const { isNarrowWebLayout } = useCompactLayout()
  const { maxWidthSize, height: windowHeight } = useWindowSize()
  const outerViewRef = useRef<View>(null)
  const scrollViewRef = useRef<ScrollView>(null)
  const scrollOffsetRef = useRef(0)
  const [containerHeight, setContainerHeight] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  // Seeded (not null) so the very first paint is already bounded - going from "unbounded" to
  // "bounded" on a later render doesn't reliably re-trigger the ScrollView's own layout
  // measurement, which left it permanently stuck reporting its unbounded, content-sized height.
  const [availableHeight, setAvailableHeight] = useState<number | null>(
    fillAvailableHeight ? FILL_AVAILABLE_HEIGHT_MIN : null
  )
  const [activeTab, setActiveTab] = useState<ActiveTab>('parsed')
  const content = messageToSign?.content
  const chainId = messageToSign?.chainId || 1n
  const isTypedMessage = content?.kind === 'typedMessage'
  // Stack label above value so long hashes don't collide with labels in narrow UIs
  // (narrow view / Safe EIP-712 compact embedding / mobile).
  // In some web fullscreen layouts the container ends up narrow too; stack in
  // that case as well to avoid overlapping text.
  const withStackedParsedRows =
    !withTwoColumnDataRow && (withCompactDataRow || isNarrowWebLayout || maxWidthSize('m'))
  const visualizationWithRows = humanizedMessage?.fullVisualization?.fields.length
    ? humanizedMessage.fullVisualization
    : undefined
  const parsedRows = useParsedMessageRows(
    content?.kind === 'typedMessage' ? content.message : null,
    chainId,
    responsiveSizeMultiplier,
    t,
    withRegularParsedText,
    addressesStatus
  )
  const integerFieldNames = useMemo(
    () =>
      content?.kind === 'typedMessage' && withDecimalIntegerRows
        ? getEip712IntegerFieldNames(content.types, content.primaryType)
        : new Set<string>(),
    [content, withDecimalIntegerRows]
  )
  const tabs = useMemo(
    () =>
      [
        ['parsed', t('Parsed')],
        ['raw', t('Raw')]
      ] as const,
    [t]
  )
  const handleTabPress = useCallback((tab: ActiveTab) => {
    setActiveTab(tab)
  }, [])
  const handlePressTab = useCallback(
    (event: GestureResponderEvent, tab: ActiveTab) => {
      event.stopPropagation()
      handleTabPress(tab)
    },
    [handleTabPress]
  )
  const ContentWrapper = disableScroll ? View : ScrollView

  useEffect(() => {
    if (disableScroll) {
      if (!hasReachedBottom) setHasReachedBottom(true)
      return
    }
    if (!messageToSign || !containerHeight || !contentHeight) return
    const isScrollNotVisible = contentHeight <= containerHeight
    if (setHasReachedBottom && !hasReachedBottom) setHasReachedBottom(isScrollNotVisible)
  }, [
    disableScroll,
    contentHeight,
    containerHeight,
    setHasReachedBottom,
    messageToSign,
    activeTab,
    rawOnly,
    hasReachedBottom
  ])

  const handleScrollDown = useCallback(() => {
    if (!containerHeight) return
    // Scroll down close to a full page on each press, keeping a small overlap for context
    const nextOffset = scrollOffsetRef.current + containerHeight * 0.9
    scrollViewRef.current?.scrollTo({ y: nextOffset, animated: true })
  }, [containerHeight])

  const measureAvailableHeight = useCallback(() => {
    if (!fillAvailableHeight || !outerViewRef.current) return

    outerViewRef.current.measureInWindow((_x, topY) => {
      const nextAvailableHeight = Math.max(
        windowHeight - topY - FILL_AVAILABLE_HEIGHT_BOTTOM_RESERVE,
        FILL_AVAILABLE_HEIGHT_MIN
      )
      setAvailableHeight((prev) => (prev === nextAvailableHeight ? prev : nextAvailableHeight))
    })
  }, [fillAvailableHeight, windowHeight])

  // Re-measure whenever the viewport resizes (windowHeight changes) - the card's own layout
  // (e.g. warnings appearing above it) triggers this too, via the onLayout below.
  useEffect(() => {
    measureAvailableHeight()
  }, [measureAvailableHeight])

  if (!messageToSign || !content) return null

  return (
    <View
      ref={outerViewRef}
      onLayout={measureAvailableHeight}
      style={[
        styles.container,
        fillAvailableHeight ? { maxHeight: availableHeight ?? FILL_AVAILABLE_HEIGHT_MIN } : null,
        // On web the card hugs a short message (up to the cap) instead of growing into a tall empty
        // box. Native keeps flex: Yoga collapses the flexed ScrollView in an auto-height parent
        fillAvailableHeight && isWeb ? { flexGrow: 0, flexBasis: 'auto', minHeight: 0 } : null,
        containerStyle
      ]}
    >
      {isTypedMessage && !rawOnly && !hideTabs && (
        <View style={[styles.tabHeader, !!separatorColor && { borderBottomColor: separatorColor }]}>
          {tabs.map(([tab, label]) => {
            const isActive = activeTab === tab

            return (
              <Pressable
                key={tab}
                onPress={(event) => handlePressTab(event, tab)}
                style={[
                  styles.tabButton,
                  {
                    borderBottomColor: isActive ? theme.secondaryAccent400 : 'transparent'
                  }
                ]}
              >
                <Text
                  fontSize={14 * responsiveSizeMultiplier}
                  weight={isActive ? 'semiBold' : 'medium'}
                  color={isActive ? theme.secondaryAccent400 : theme.secondaryText}
                >
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      )}
      <ContentWrapper
        style={[
          styles.contentWrapper,
          // A 0 flex-basis would collapse the rows once the container stops stretching
          fillAvailableHeight && isWeb && { flexGrow: 0, flexBasis: 'auto' }
        ]}
        {...(!disableScroll
          ? {
              ref: scrollViewRef,
              scrollEnabled,
              onScroll: (e: { nativeEvent: NativeScrollEvent }) => {
                scrollOffsetRef.current = e.nativeEvent.contentOffset.y
                if (isCloseToBottom(e.nativeEvent) && setHasReachedBottom) setHasReachedBottom(true)
              },
              onLayout: (e: { nativeEvent: { layout: { height: number } } }) => {
                setContainerHeight(e.nativeEvent.layout.height)
              },
              onContentSizeChange: (_: number, height: number) => {
                setContentHeight(height)
              },
              scrollEventThrottle: 16
            }
          : {})}
      >
        {isTypedMessage && (rawOnly || activeTab === 'raw') && (
          <RawTypedMessage
            text={stringify(content, { pretty: true })}
            responsiveSizeMultiplier={responsiveSizeMultiplier}
            addressesStatus={addressesStatus}
            style={styles.rawText}
          />
        )}
        {isTypedMessage &&
          !rawOnly &&
          activeTab === 'parsed' &&
          (visualizationWithRows ? (
            <HumanizedVisualization
              data={visualizationWithRows}
              chainId={chainId}
              sizeMultiplierSize={responsiveSizeMultiplier}
              textSize={14}
              hasPadding={false}
              mode="description"
            />
          ) : (
            <View>
              {parsedRows.map((i) => {
                const plainValue =
                  typeof i.componentToReturn === 'string' || typeof i.componentToReturn === 'number'
                    ? i.componentToReturn
                    : null
                const hasPlainValue = plainValue !== null
                const displayedValue = hasPlainValue
                  ? getParsedMessageValue(
                      i.label,
                      plainValue,
                      integerFieldNames,
                      parsedValueMaxLength
                    )
                  : i.componentToReturn
                const copyValue =
                  typeof plainValue === 'string' &&
                  isParsedMessageValueShortened(
                    i.label,
                    plainValue,
                    integerFieldNames,
                    parsedValueMaxLength
                  )
                    ? plainValue
                    : null

                return (
                  <View
                    key={`${i.path}-${i.value}`}
                    style={[
                      styles.parsedRow,
                      withTwoColumnDataRow && { flexWrap: 'nowrap' },
                      withStackedParsedRows && {
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        justifyContent: 'flex-start',
                        flexWrap: 'nowrap'
                      },
                      {
                        marginBottom:
                          i.isArrayItem && isHexString(String(i.value))
                            ? SPACING_TY * responsiveSizeMultiplier
                            : 0
                      }
                    ]}
                  >
                    <Text
                      selectable
                      weight={withRegularParsedText ? 'regular' : 'semiBold'}
                      fontSize={14 * responsiveSizeMultiplier}
                      appearance="secondaryText"
                      style={[
                        styles.parsedLabel,
                        withTwoColumnDataRow && { minWidth: 0 },
                        withStackedParsedRows && { flex: 0, minWidth: 0, width: '100%' },
                        {
                          marginLeft: Math.max(i.n - 1, 0) * SPACING_SM * responsiveSizeMultiplier
                        }
                      ]}
                    >
                      {i.label}
                    </Text>
                    <View
                      style={[
                        styles.parsedValue,
                        withTwoColumnDataRow && { minWidth: 0 },
                        withStackedParsedRows && {
                          flex: 0,
                          minWidth: 0,
                          width: '100%',
                          justifyContent: 'flex-start',
                          marginTop: SPACING_TY / 2
                        }
                      ]}
                    >
                      {hasPlainValue ? (
                        <>
                          <Text
                            selectable
                            weight={withRegularParsedText ? 'regular' : 'medium'}
                            fontSize={14 * responsiveSizeMultiplier}
                            appearance="primaryText"
                            style={[
                              styles.parsedValueText,
                              withStackedParsedRows && { textAlign: 'left', flexShrink: 1 }
                            ]}
                          >
                            {displayedValue}
                          </Text>
                          {!!copyValue && (
                            <CopyText
                              text={copyValue}
                              iconColor={theme.secondaryText}
                              iconSize={16 * responsiveSizeMultiplier}
                              style={spacings.mlMi}
                            />
                          )}
                        </>
                      ) : (
                        i.componentToReturn
                      )}
                    </View>
                  </View>
                )
              })}
            </View>
          ))}
        {content.kind === 'authorization-7702' && (
          <Text
            selectable
            weight="regular"
            fontSize={(maxWidthSize('xl') ? 14 : 12) * responsiveSizeMultiplier}
            appearance="secondaryText"
            style={spacings.mb}
          >
            {getMessageAsText(content.message as Hex)}
          </Text>
        )}
        {(content.kind === 'message' || content.kind === 'siwe') && (
          <Text
            selectable
            weight="regular"
            fontSize={(maxWidthSize('xl') ? 14 : 12) * responsiveSizeMultiplier}
            appearance="secondaryText"
            style={spacings.mb}
          >
            {getMessageAsText(content.message as Hex) || t('(Empty message)')}
          </Text>
        )}
      </ContentWrapper>
      {!disableScroll && !!containerHeight && !!contentHeight && withScrollDownArrow && (
        <AnimatedDownArrow
          isVisible={contentHeight > containerHeight && !hasReachedBottom}
          appearance="primary"
          onPress={handleScrollDown}
        />
      )}
    </View>
  )
}

export default memo(FallbackVisualization)
