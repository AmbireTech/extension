import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Dimensions, Pressable, View, ViewStyle } from 'react-native'

import { Dapp } from '@ambire-common/interfaces/dapp'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import Avatar from '@common/components/Avatar'
import { BOTTOM_SHEET_Z_INDEX } from '@common/components/BottomSheet/styles'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { AnimatedPressable } from '@common/hooks/useHover'
import usePrevious from '@common/hooks/usePrevious'
import useTheme from '@common/hooks/useTheme'
import AccountPreferences from '@common/modules/explore/components/ManageApp/AccountPreferences'
import DisguiseAsMetaMask from '@common/modules/explore/components/ManageApp/DisguiseAsMetaMask'
import AccountSelect from '@common/modules/header/components/AccountSelect'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { Portal } from '@gorhom/portal'
import { reloadCurrentTab } from '@web/extension-services/background/webapi/tab'

import useDappConnectedAccount from '../../hooks/useDappConnectedAccount'
import DappIcon from '../DappIcon'
import DisconnectButton from './DisconnectButton'
import NetworkSelector from './NetworkSelector'

interface ManageAppProps {
  dapp: Dapp
  children: React.ReactNode
  withCurrentAccount?: boolean
  isParentHovered?: boolean
  buttonProps?: Omit<React.ComponentProps<typeof Pressable>, 'onPress' | 'ref'>
  style?: ViewStyle
  onClosed?: () => void
}

const MAX_APP_NAME_LENGTH = 20

const AppData = ({ dapp }: { dapp: Dapp }) => {
  let hostname = ''
  try {
    hostname = new URL(dapp.url).hostname.replace('www.', '')
  } catch (e) {
    console.error('Error parsing dapp URL:', e, 'URL:', dapp.url, 'Dapp id:', dapp.id)
  }

  return (
    <View
      style={{
        ...flexbox.directionRow,
        ...flexbox.alignCenter,
        ...spacings.phTy
      }}
    >
      {/* Shows the initials in place of a hidden logo, and keeps the status dots */}
      <DappIcon dapp={dapp} />
      <View style={[flexbox.flex1, spacings.mlSm]}>
        <Text
          weight="medium"
          numberOfLines={1}
          fontSize={14}
          dataSet={
            dapp.name.length <= MAX_APP_NAME_LENGTH
              ? undefined
              : createGlobalTooltipDataSet({
                  id: 'dapp-name-tooltip',
                  content: dapp.name
                })
          }
        >
          {dapp.name.length > MAX_APP_NAME_LENGTH
            ? `${dapp.name.slice(0, MAX_APP_NAME_LENGTH)}...`
            : dapp.name}
        </Text>
        <Text fontSize={12} appearance="tertiaryText">
          {hostname}
        </Text>
      </View>
    </View>
  )
}

const ManageApp = ({
  dapp,
  children,
  withCurrentAccount = false,
  isParentHovered,
  buttonProps,
  style = {}
}: ManageAppProps) => {
  const { theme } = useTheme()
  // The app may see another account than the selected one
  const account = useDappConnectedAccount(dapp)
  const [isOpen, setIsOpen] = useState(false)
  const [isNetworkSelectorExpanded, setIsNetworkSelectorExpanded] = useState(false)
  const [isSelfHovered, setIsSelfHovered] = useState(false)
  const parentRef = useRef<View>(null)
  const [isManageAccountsOpen, setIsManageAccountsOpen] = useState(false)

  const [menuEl, setMenuEl] = useState<View | null>(null)
  const [position, setPosition] = useState<{
    top?: number
    bottom?: number
    left: number
    /** The room left between the trigger and the screen's edge, so the menu never touches it */
    maxHeight?: number
    isAbove: boolean
    // Horizontal offset of the trigger's center within the menu, used as the scale origin
    originX: number
  }>({ left: 0, isAbove: false, originX: 0 })
  const [isPositioned, setIsPositioned] = useState(false)
  const scaleAnim = useRef(new Animated.Value(0)).current
  const opacityAnim = useRef(new Animated.Value(0)).current
  const prevIsOpen = usePrevious(isOpen)
  const [isVisible, setIsVisible] = useState(isOpen)

  const applyPosition = useCallback(
    (
      pageX: number,
      pageY: number,
      width: number,
      height: number,
      menuWidth: number,
      menuHeight: number
    ) => {
      const screenWidth = isWeb ? window.innerWidth : Dimensions.get('window').width
      const screenHeight = isWeb ? window.innerHeight : Dimensions.get('window').height
      const GAP = 16
      const NETWORK_SELECTOR_MAX_HEIGHT = 320

      const spaceAbove = pageY
      const spaceBelow = screenHeight - (pageY + height)
      const hasSpaceAbove =
        menuHeight > 0 && spaceAbove >= menuHeight + NETWORK_SELECTOR_MAX_HEIGHT + GAP
      const hasSpaceBelow = spaceBelow >= menuHeight + GAP
      const positionAbove = hasSpaceAbove || (!hasSpaceBelow && spaceAbove >= spaceBelow)

      const verticalPos = positionAbove
        ? { bottom: screenHeight - pageY + GAP, maxHeight: spaceAbove - 2 * GAP }
        : { top: pageY + height + GAP, maxHeight: spaceBelow - 2 * GAP }

      let left = pageX - SPACING_SM
      // Doesn't fit to the right of the trigger, so push it as far right as the viewport allows
      // instead of aligning it to the trigger, which would leave it floating mid-screen
      if (menuWidth > 0 && left + menuWidth > screenWidth - GAP) {
        left = screenWidth - GAP - menuWidth
      }
      left = Math.max(GAP, left)

      setPosition({
        ...verticalPos,
        left,
        isAbove: positionAbove,
        originX: Math.min(Math.max(pageX + width / 2 - left, 0), menuWidth)
      })
      setIsPositioned(true)
    },
    []
  )

  useEffect(() => {
    if (!menuEl || !parentRef.current) return

    if (isWeb) {
      const parentRect = (parentRef.current as unknown as HTMLElement).getBoundingClientRect()
      const el = menuEl as unknown as HTMLElement
      applyPosition(
        parentRect.left,
        parentRect.top,
        parentRect.width,
        parentRect.height,
        el.offsetWidth,
        el.offsetHeight
      )
    } else {
      parentRef.current.measure((x, y, width, height, pageX, pageY) => {
        ;(menuEl as View).measure((_mx, _my, menuWidth, menuHeight) => {
          applyPosition(pageX, pageY, width, height, menuWidth, menuHeight)
        })
      })
    }
  }, [menuEl, applyPosition])

  useEffect(() => {
    if (!isPositioned) return
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 100, friction: 10 }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 200, useNativeDriver: true })
    ]).start()
  }, [isPositioned, scaleAnim, opacityAnim])

  useEffect(() => {
    if (!isWeb) return
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuEl &&
        // @ts-ignore
        !menuEl.contains(event.target as Node) &&
        // @ts-ignore
        !parentRef.current?.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuEl])

  useEffect(() => {
    if (isOpen && !prevIsOpen) {
      scaleAnim.setValue(0)
      opacityAnim.setValue(0)
      setIsPositioned(false)
      setIsNetworkSelectorExpanded(false)
      setIsVisible(true)
    } else if (!isOpen && prevIsOpen) {
      Animated.parallel([
        Animated.timing(scaleAnim, { toValue: 0, duration: 150, useNativeDriver: !isWeb }),
        Animated.timing(opacityAnim, { toValue: 0, duration: 150, useNativeDriver: !isWeb })
      ]).start(({ finished }) => {
        if (finished) setIsVisible(false)
      })
    }
  }, [isOpen, scaleAnim, opacityAnim, prevIsOpen])

  const isBlacklisted = dapp.blacklisted === 'BLACKLISTED'

  const handlePress = useCallback(() => {
    // A blacklisted app gets the menu only so the user can disconnect from it. Opening it while
    // disconnected would offer nothing but the disguise, which must never help reach a phishing app.
    if (isBlacklisted && !dapp.isConnected) return

    setIsOpen((prev) => !prev)
  }, [isBlacklisted, dapp.isConnected])

  const showChildren = isParentHovered === undefined || isParentHovered || isSelfHovered

  return (
    <View style={{ zIndex: BOTTOM_SHEET_Z_INDEX - 1 }}>
      <AnimatedPressable
        ref={parentRef}
        {...(buttonProps as any)}
        onPress={handlePress}
        // @ts-ignore - web-only hover events
        onMouseEnter={() => setIsSelfHovered(true)}
        onMouseLeave={() => setIsSelfHovered(false)}
      >
        {showChildren ? children : null}
      </AnimatedPressable>

      {/* Remounted per app, so unsaved edits made for one app are never saved for the next */}
      <AccountSelect
        key={dapp.id}
        dappToManage={dapp}
        isOpen={isManageAccountsOpen}
        setIsOpen={setIsManageAccountsOpen}
      />

      {isVisible && (
        <Portal hostName="global">
          <Animated.View
            ref={setMenuEl as any}
            style={{
              position: 'absolute',
              top: position.top,
              bottom: position.bottom,
              left: position.left,
              // The network list shrinks to fit, see `NetworkSelector`
              maxHeight: position.maxHeight,
              zIndex: BOTTOM_SHEET_Z_INDEX - 1,
              transform: [
                {
                  translateY: scaleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [position.isAbove ? 20 : -20, 0]
                  })
                },
                { scale: scaleAnim }
              ],
              transformOrigin: `${position.originX}px ${position.isAbove ? 'bottom' : 'top'}`,
              minWidth: 216,
              opacity: isPositioned ? opacityAnim : 0,
              ...spacings.phTy,
              ...spacings.pvTy,
              backgroundColor: theme.secondaryBackground,
              borderRadius: BORDER_RADIUS_CARD,
              ...style
            }}
          >
            {!!dapp.isConnected && (
              <>
                <NetworkSelector
                  dapp={dapp}
                  isAbove={position.isAbove}
                  isExpanded={isNetworkSelectorExpanded}
                  setIsExpanded={setIsNetworkSelectorExpanded}
                />
                {!!withCurrentAccount && !!account && (
                  <View
                    style={[
                      flexbox.directionRow,
                      flexbox.alignCenter,
                      flexbox.justifySpaceBetween,
                      spacings.ph,
                      spacings.pvSm,
                      { borderRadius: BORDER_RADIUS_INNER_CARD }
                    ]}
                  >
                    <Text fontSize={14} weight="medium" appearance="tertiaryText">
                      Connect Wallet
                    </Text>
                    <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                      <Avatar pfp={account.preferences.pfp} address={account.addr} size={20} />
                      <Text fontSize={12} weight="medium">
                        {shortenAddress(account.addr, 13)}
                      </Text>
                    </View>
                  </View>
                )}
                <AccountPreferences
                  dapp={dapp}
                  onManageAccountsPress={() => {
                    setIsOpen(false)
                    setIsManageAccountsOpen(true)
                  }}
                  closeMenu={() => setIsOpen(false)}
                />
              </>
            )}
            {!isBlacklisted && !dapp.isConnected && (
              <View style={spacings.mbTy}>
                <DisguiseAsMetaMask
                  dapp={dapp}
                  onToggled={() => {
                    setIsOpen(false)
                    void reloadCurrentTab()
                  }}
                />
              </View>
            )}
            {!!dapp.isConnected && <DisconnectButton dapp={dapp} setIsOpen={setIsOpen} />}
            <AppData dapp={dapp} />
          </Animated.View>
        </Portal>
      )}
    </View>
  )
}

export default React.memo(ManageApp)
