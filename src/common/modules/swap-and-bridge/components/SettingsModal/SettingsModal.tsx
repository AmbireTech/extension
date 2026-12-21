import React, { useCallback, useEffect, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'

import CheckIcon from '@common/assets/svg/CheckIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useElementSize from '@common/hooks/useElementSize'
import { useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { SPACING, SPACING_TY } from '@common/styles/spacings'
import { Portal } from '@gorhom/portal'

import getStyles, { SETTINGS_MODAL_WIDTH } from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const SETTINGS_ICON_SIZE = 20

/** One choice of the menu, marked with a check when chosen, as in an iOS menu */
const PriorityOption = ({
  text,
  value,
  isSelected,
  onSelect
}: {
  text: string
  value: string
  isSelected: boolean
  onSelect: (value: string) => void
}) => {
  const { styles, theme } = useTheme(getStyles)

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={() => onSelect(value)}
    >
      {({ hovered }: any) => (
        <View style={[styles.option, hovered && styles.optionHovered]}>
          <Text fontSize={14} weight="medium">
            {text}
          </Text>
          {isSelected && <CheckIcon width={20} height={20} color={theme.primaryAccent} />}
        </View>
      )}
    </Pressable>
  )
}

interface Props {
  handleToggleSettingsMenu: () => void
  settingModalVisible: boolean
}

const selectRoutePriority = (state: AllControllersMappingType['SwapAndBridgeController']) =>
  state.routePriority

const SettingsModal: React.FC<Props> = ({ handleToggleSettingsMenu, settingModalVisible }) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const settingButtonRef: any = useRef(null)
  const settingMenuRef: any = useRef(null)
  const { state: routePriority } = useController('SwapAndBridgeController', selectRoutePriority)
  const { dispatch: swapAndBridgeDispatch } = useController('SwapAndBridgeController')
  const { x: settingButtonX, y: settingButtonY } = useElementSize(settingButtonRef)
  const [bindAnim, , isHovered, , animatedValues] = useCustomHover({
    property: 'rotateZ' as any,
    values: { from: 0, to: 1 },
    duration: 350
  })

  // close menu on click outside
  useEffect(() => {
    if (!isWeb) return
    function handleClickOutside(event: MouseEvent) {
      if (!settingModalVisible) return

      if (settingMenuRef.current && !settingMenuRef.current?.contains(event.target)) {
        handleToggleSettingsMenu()
      }
    }
    document.addEventListener('mousedown', handleClickOutside, { passive: true })
    return () => {
      if (!isWeb) return
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [settingModalVisible, handleToggleSettingsMenu])

  const handleSelectPriority = useCallback(
    (value: string) => {
      swapAndBridgeDispatch({
        type: 'method',
        params: { method: 'updateForm', args: [{ routePriority: value as any }, undefined] }
      })
    },
    [swapAndBridgeDispatch]
  )

  const rotateInterpolate =
    animatedValues && animatedValues[0]
      ? animatedValues[0].value.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '110deg']
        })
      : null

  return (
    <>
      <View ref={settingButtonRef} testID="route-priority-sab">
        <Pressable onPress={handleToggleSettingsMenu} {...bindAnim}>
          <Animated.View style={{ transform: [{ rotateZ: rotateInterpolate || '0deg' }] }}>
            <SettingsIcon
              width={SETTINGS_ICON_SIZE}
              height={SETTINGS_ICON_SIZE}
              color={isHovered || settingModalVisible ? theme.primaryText : theme.iconPrimary}
            />
          </Animated.View>
        </Pressable>
      </View>
      {!!settingModalVisible && (
        <Portal hostName="global">
          <View
            ref={settingMenuRef}
            style={[
              styles.settingModal,
              {
                left: settingButtonX - SETTINGS_MODAL_WIDTH + SPACING + SETTINGS_ICON_SIZE,
                top: settingButtonY + SETTINGS_ICON_SIZE + SPACING_TY
              }
            ]}
          >
            <Text fontSize={14} weight="medium" appearance="secondaryText" style={styles.title}>
              {t('Route priority')}
            </Text>
            <PriorityOption
              text={t('Highest return')}
              value="output"
              isSelected={routePriority === 'output'}
              onSelect={handleSelectPriority}
            />
            <PriorityOption
              text={t('Fastest transfer')}
              value="time"
              isSelected={routePriority === 'time'}
              onSelect={handleSelectPriority}
            />
          </View>
        </Portal>
      )}
    </>
  )
}

export default React.memo(SettingsModal)
