import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, LayoutChangeEvent, ScrollView, View } from 'react-native'

import AmbireLogoSquare from '@common/assets/svg/AmbireLogoSquare'
import DiagonalRightArrowIcon from '@common/assets/svg/DiagonalRightArrowIcon'
import GridPlusIcon from '@common/assets/svg/GridPlusIcon'
import ImportAccountIcon from '@common/assets/svg/ImportAccountIcon'
import ImportJsonIcon from '@common/assets/svg/ImportJsonIcon'
import LedgerBadgeIcon from '@common/assets/svg/LedgerBadgeIcon'
import OneKeyIcon from '@common/assets/svg/OneKeyIcon'
import PQ1BadgeIcon from '@common/assets/svg/PQ1BadgeIcon'
import PrivateKeyIcon from '@common/assets/svg/PrivateKeyIcon'
import ReceiveIcon from '@common/assets/svg/ReceiveIcon'
import RightArrowIcon from '@common/assets/svg/RightArrowIcon'
import SafeIcon from '@common/assets/svg/SafeIcon'
import SeedPhraseIcon from '@common/assets/svg/SeedPhraseIcon'
import SingleKeyIcon from '@common/assets/svg/SingleKeyIcon'
import TrezorBadgeIcon from '@common/assets/svg/TrezorBadgeIcon'
import ViewOnlyIcon from '@common/assets/svg/ViewOnlyIcon'
import Button from '@common/components/Button'
import Panel from '@common/components/Panel'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { AnimatedPressable, useMultiHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import ExpandableImportMethod, {
  getImportMethodTestID,
  IMPORT_METHOD_ICON_SLOT_SIZE,
  ImportMethod
} from '@common/modules/auth/components/ExpandableImportMethod'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import useAccountPickerHardwareInit from '@common/modules/hardware-wallets/hooks/useAccountPickerHardwareInit'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import { isSafari } from '@web/constants/browserapi'
import { isAmbireIceEnabled } from '@web/modules/hardware-wallet/ambire-ice/constants'

import getStyles from './styles'

export const CARD_WIDTH = 400
const VISIBLE_BUTTONS_COUNT = 6

/** An import method that opens into several, instead of going on by itself */
type ExpandableImportMethodType = Pick<ImportMethod, 'title' | 'icon' | 'iconSize'> & {
  options: ImportMethod[]
}

type ButtonType = ImportMethod | ExpandableImportMethodType

const ImportExistingAccountSelectorScreen = () => {
  const { theme } = useTheme(getStyles)
  const { t } = useTranslation()
  const wrapperRef = useRef<View | null>(null)

  const { goToPrevRoute, goToNextRoute } = useOnboardingNavigation()
  const initAccountPicker = useAccountPickerHardwareInit()
  // Trezor and GridPlus connect from here, as their own windows ask for the device
  const connectHardwareWallet = useCallback(
    (
      type:
        | 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR'
        | 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE'
    ) =>
      initAccountPicker({ type }).catch((error) => {
        // The controller reports its own failures
        console.error('Failed to set the account picker up for the hardware wallet', error)
      }),
    [initAccountPicker]
  )
  const [showMore, setShowMore] = useState(false)
  const [expandedMethodTitle, setExpandedMethodTitle] = useState<string | null>(null)
  // Measured, as it changes when an expandable method in it opens
  const [moreMethodsHeight, setMoreMethodsHeight] = useState(0)

  const animatedHeight = useRef(new Animated.Value(0)).current
  const animatedOpacity = useRef(new Animated.Value(0)).current
  const { addToast } = useToast()
  const [bindAnim, animStyle] = useMultiHover({
    values: [
      {
        property: 'backgroundColor',
        from: hexToRgba(theme.secondaryBackground, 0),
        to: theme.secondaryBackground
      },
      {
        property: 'translateX',
        from: 0,
        to: showMore ? -2 : 2
      },
      {
        property: 'translateY',
        from: 0,
        to: 2
      }
    ]
  })

  const buttons: ButtonType[] = useMemo(
    () => [
      {
        // Accounts the user already has in the Ambire mobile app come over with a sync
        title: 'Already an Ambire user',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.importFromMobile)
        },
        icon: AmbireLogoSquare,
        // The full Ambire purple, not the logo's default lighter tint
        iconColor: theme.primary
      },
      {
        title: 'Private key',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.importPrivateKey)
        },
        icon: PrivateKeyIcon
      },
      {
        title: 'Recovery phrase',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.importSeedPhrase)
        },
        icon: SeedPhraseIcon
      },
      {
        title: 'Trezor',
        onPress: () => {
          if (isSafari()) {
            addToast(
              t(
                "Your browser doesn't support WebUSB, which is required for the Trezor device. Please try using a different browser."
              ),
              { type: 'error' }
            )
          } else {
            void connectHardwareWallet('MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR')
          }
        },
        icon: TrezorBadgeIcon
      },
      // Only in builds with AMBIRE_ICE=true. Right after Trezor, as it runs Trezor's firmware,
      // and within the options shown before "show more"
      ...(isAmbireIceEnabled
        ? [
            {
              title: t('Ambire Ice'),
              onPress: () => {
                goToNextRoute(WEB_ROUTES.ambireIceConnect)
              },
              icon: AmbireLogoSquare,
              iconColor: theme.primary
            }
          ]
        : []),
      {
        title: 'Ledger',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.ledgerConnect)
        },
        icon: LedgerBadgeIcon
      },
      {
        title: t('OneKey'),
        onPress: () => {
          goToNextRoute(WEB_ROUTES.oneKeyConnect)
        },
        icon: OneKeyIcon
      },
      {
        title: 'Grid Plus',
        onPress: () => {
          void connectHardwareWallet('MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE')
        },
        icon: GridPlusIcon
      },
      {
        title: 'Safe',
        icon: SafeIcon,
        iconSize: 20,
        options: [
          // The same text and icons as the Safe options of the add account menu
          {
            title: 'Import by address',
            onPress: () => {
              goToNextRoute(WEB_ROUTES.safeImportAddress)
            },
            icon: ImportAccountIcon,
            testID: getImportMethodTestID('Safe by address')
          },
          {
            title: 'Import by owner',
            onPress: () => {
              goToNextRoute(WEB_ROUTES.safeImportByOwner)
            },
            icon: SingleKeyIcon,
            testID: getImportMethodTestID('Safe by owner')
          }
        ]
      },
      {
        title: 'QR-based',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.qrConnect)
        },
        icon: ReceiveIcon
      },
      {
        title: 'PQ1 (post-quantum)',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.pq1Connect)
        },
        icon: PQ1BadgeIcon
      },
      {
        title: 'JSON backup file',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.importSmartAccountJson)
        },
        icon: ImportJsonIcon
      },
      {
        title: 'Watch an address',
        onPress: () => {
          goToNextRoute(WEB_ROUTES.viewOnlyAccountAdder)
        },
        icon: ViewOnlyIcon
      }
    ],
    [goToNextRoute, addToast, connectHardwareWallet, t, theme.primary]
  )

  useEffect(() => {
    Animated.timing(animatedOpacity, {
      toValue: showMore ? 1 : 0,
      duration: 300,
      useNativeDriver: true
    }).start()

    Animated.timing(animatedHeight, {
      toValue: showMore ? moreMethodsHeight : 0,
      duration: 300,
      useNativeDriver: false
    }).start()
  }, [animatedHeight, animatedOpacity, showMore, moreMethodsHeight])

  const handleMoreMethodsLayout = useCallback((event: LayoutChangeEvent) => {
    setMoreMethodsHeight(event.nativeEvent.layout.height)
  }, [])

  const toggleExpandedMethod = useCallback((title: string) => {
    setExpandedMethodTitle((prevTitle) => (prevTitle === title ? null : title))
  }, [])

  const renderImportMethod = useCallback(
    (button: ButtonType) => {
      if ('options' in button) {
        return (
          <ExpandableImportMethod
            key={button.title}
            title={button.title}
            icon={button.icon}
            iconSize={button.iconSize}
            options={button.options}
            isExpanded={expandedMethodTitle === button.title}
            onToggle={() => toggleExpandedMethod(button.title)}
          />
        )
      }

      const {
        title,
        onPress,
        icon: IconComponent,
        iconSize = IMPORT_METHOD_ICON_SLOT_SIZE,
        iconColor
      } = button

      return (
        <Button
          key={title}
          type="tertiary"
          onPress={onPress}
          testID={getImportMethodTestID(title)}
          childrenContainerStyle={{
            ...flexbox.directionRow,
            ...flexbox.alignCenter,
            ...flexbox.justifySpaceBetween,
            ...flexbox.flex1
          }}
        >
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>
            <View
              style={[
                flexbox.center,
                { width: IMPORT_METHOD_ICON_SLOT_SIZE, height: IMPORT_METHOD_ICON_SLOT_SIZE }
              ]}
            >
              <IconComponent
                width={iconSize}
                height={iconSize}
                color={iconColor || theme.iconPrimary}
              />
            </View>
            <Text style={spacings.mlSm} fontSize={16} weight="medium">
              {t(title)}
            </Text>
          </View>
          <RightArrowIcon color={theme.iconPrimary} />
        </Button>
      )
    },
    [t, theme.iconPrimary, expandedMethodTitle, toggleExpandedMethod]
  )

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      <TabLayoutWrapperMainContent wrapperRef={wrapperRef} contentContainerStyle={spacings.mbLg}>
        <Panel
          type="onboarding"
          spacingsSize="small"
          withBackButton
          onBackButtonPress={goToPrevRoute}
          title={t('Select import method')}
        >
          <View style={[flexbox.justifySpaceBetween, flexbox.flex1]}>
            <ScrollView contentContainerStyle={[flexbox.justifySpaceBetween]}>
              {buttons.slice(0, VISIBLE_BUTTONS_COUNT).map(renderImportMethod)}
              <Animated.View
                style={{ height: animatedHeight, opacity: animatedOpacity, overflow: 'hidden' }}
              >
                <View onLayout={handleMoreMethodsLayout}>
                  {buttons.slice(VISIBLE_BUTTONS_COUNT).map(renderImportMethod)}
                </View>
              </Animated.View>
            </ScrollView>
            {buttons.length > VISIBLE_BUTTONS_COUNT && (
              <AnimatedPressable
                onPress={() => setShowMore(!showMore)}
                testID="show-more-btn"
                style={[
                  flexbox.directionRow,
                  flexbox.alignCenter,
                  spacings.pvMi,
                  spacings.prTy,
                  spacings.plSm,
                  {
                    borderRadius: 50,
                    alignSelf: 'center',
                    backgroundColor: animStyle.backgroundColor
                  }
                ]}
                {...bindAnim}
              >
                <Text appearance="tertiaryText" style={spacings.mrMi} fontSize={14} weight="medium">
                  {t(showMore ? 'Less' : 'More')}
                </Text>
                <Animated.View
                  style={{
                    transform: [
                      {
                        translateX: animStyle.translateX as any
                      },
                      {
                        translateY: animStyle.translateY as any
                      }
                    ]
                  }}
                >
                  <DiagonalRightArrowIcon
                    color={theme.iconPrimary}
                    height={20}
                    width={20}
                    style={{
                      transform: [{ rotate: showMore ? '270deg' : '0deg' }]
                    }}
                  />
                </Animated.View>
              </AnimatedPressable>
            )}
          </View>
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(ImportExistingAccountSelectorScreen)
