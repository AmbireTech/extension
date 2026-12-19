import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, TextStyle, View, ViewStyle } from 'react-native'

import { Dapp } from '@ambire-common/interfaces/dapp'
import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import NetworkIcon from '@common/components/NetworkIcon'
import AccountOption from '@common/components/Option/AccountOption'
import Select from '@common/components/Select'
import { SelectValue } from '@common/components/Select/types'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useController from '@common/hooks/useController'
import { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import DappItem from '@common/modules/explore/components/DappItem'
import DisguiseAsMetaMask from '@common/modules/explore/components/ManageApp/DisguiseAsMetaMask'
import ManageAppConnections from '@common/modules/explore/components/ManageApp/ManageAppConnections'
import useDappConnectedAccount from '@common/modules/explore/hooks/useDappConnectedAccount'
import useManageApp from '@common/modules/explore/hooks/useManageApp'
import AccountSelect from '@common/modules/header/components/AccountSelect'
import spacings, { FIELD_LABEL_GAP, SPACING_TY } from '@common/styles/spacings'
import {
  BORDER_RADIUS_CARD,
  BORDER_RADIUS_NOTICE,
  getPillRadius
} from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { sortNetworksByBalance } from '@common/utils/sorting'

// The same footprint the sheet's other row action ("Manage") has, with a floor on the width so
// flipping between "Trust" and "Untrust" cannot shift the row. Both labels sit well below it.
const TRUST_BUTTON_STYLE: ViewStyle = { ...spacings.mlSm, height: 50, minWidth: 90 }
// The label of a field, like the Chain select's: 16 in and 6 above the field
const SECTION_LABEL_STYLE: TextStyle = { ...spacings.ph, marginBottom: FIELD_LABEL_GAP }

interface ManageAppProps {
  dapp: Dapp
  children: React.ReactNode
  isParentHovered?: boolean
  buttonProps?: Omit<React.ComponentProps<typeof Pressable>, 'onPress' | 'ref'>
  style?: ViewStyle
  onClosed?: () => void
  onReloadDapp?: () => void
}

const ManageApp = ({
  dapp,
  children,
  buttonProps,
  style = {},
  onClosed,
  onReloadDapp
}: ManageAppProps) => {
  const { theme } = useTheme()
  const { networks, onDisconnect, onDisconnectWcSession, onSelectNetwork, onToggleTrust } =
    useManageApp(dapp)
  const { ref: sheetRef, open, close } = useSheetRef()
  const [isManageAccountsOpen, setIsManageAccountsOpen] = useState(false)
  // Every app in Explore has its own ManageApp, so the account sheet mounts only once this one
  // opens - before its Manage button can be pressed, so the sheet is ready to open by then
  const [hasOpened, setHasOpened] = useState(false)
  const { t } = useTranslation()
  const { state: balancePerNetwork } = useController(
    'SelectedAccountController',
    (state) => state.portfolio.balancePerNetwork
  )

  const connectedSources = dapp.connectedSources ?? []

  const handleOpen = useCallback(() => {
    setHasOpened(true)
    open()
  }, [open])

  const onPressDisconnect = useCallback(() => {
    onDisconnect()
    close()
  }, [onDisconnect, close])

  const networksOptions: SelectValue[] = useMemo(
    () =>
      sortNetworksByBalance(networks, balancePerNetwork).map((n) => ({
        value: n.chainId.toString(),
        extraSearchProps: { name: n.name },
        label: (
          <Text weight="medium" fontSize={14} numberOfLines={1}>
            {n.name}
          </Text>
        ),
        icon: <NetworkIcon size={24} id={n.chainId.toString()} />
      })),
    [networks, balancePerNetwork]
  )

  const selectedNetwork = useMemo(
    () => networksOptions.find((o) => o.value === dapp.chainId?.toString()),
    [networksOptions, dapp.chainId]
  )

  const handleSetNetwork = useCallback(
    (option: SelectValue) => {
      onSelectNetwork(BigInt(option.value))
    },
    [onSelectNetwork]
  )

  // The dapp can be scoped to a subset of accounts, so it may not see the selected one
  const connectedAccount = useDappConnectedAccount(dapp)

  return (
    <>
      <AnimatedPressable
        onPress={handleOpen}
        hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
        {...(buttonProps as any)}
      >
        {children}
      </AnimatedPressable>

      <BottomSheet
        id="manage-app"
        sheetRef={sheetRef}
        closeBottomSheet={close}
        onClosed={onClosed}
        adjustToContentHeight
        style={style}
      >
        <SheetHeaderRow>
          <Text weight="semiBold" fontSize={18} style={{ textAlign: 'center' }}>
            {t('Manage app')}
          </Text>
        </SheetHeaderRow>

        <View style={spacings.mbSm}>
          <DappItem {...dapp} isInSettings onPressOverride={() => {}} />
        </View>

        <Select
          value={selectedNetwork}
          setValue={handleSetNetwork}
          options={networksOptions}
          label={t('Chain')}
          withSearch
          bottomSheetTitle={t('Chain')}
        />

        {!!connectedAccount && (
          <View style={spacings.mbSm}>
            <Text
              fontSize={14}
              weight="medium"
              appearance="secondaryText"
              style={SECTION_LABEL_STYLE}
            >
              {t('Account')}
            </Text>
            <View style={[flexbox.directionRow, flexbox.alignCenter]}>
              <View
                style={[
                  flexbox.flex1,
                  flexbox.directionRow,
                  flexbox.alignCenter,
                  spacings.ph,
                  // The avatar sits as far from the round end as from the top, like the Chain select's icon
                  { paddingLeft: SPACING_TY },
                  {
                    backgroundColor: theme.secondaryBackground,
                    height: 50,
                    borderRadius: getPillRadius(50)
                  }
                ]}
              >
                <AccountOption acc={connectedAccount} />
              </View>
              <Button
                type="secondary"
                text={t('Manage')}
                onPress={() => setIsManageAccountsOpen(true)}
                hasBottomSpacing={false}
                style={{ ...spacings.mlSm, height: 50 }}
              />
            </View>
          </View>
        )}

        {isMobile && hasOpened && (
          <ManageAppConnections
            dapp={dapp}
            onDisconnectSource={onDisconnect}
            onDisconnectWcSession={onDisconnectWcSession}
          />
        )}

        {dapp.blacklisted === 'SUSPICIOUS_HOSTING' && (
          <View style={spacings.mbSm}>
            <Text
              fontSize={14}
              weight="medium"
              appearance="secondaryText"
              style={SECTION_LABEL_STYLE}
            >
              {t('Suspicious app hosting')}
            </Text>
            <View style={[flexbox.directionRow, flexbox.alignCenter]}>
              <View
                style={[
                  flexbox.flex1,
                  { borderRadius: BORDER_RADIUS_NOTICE },
                  spacings.ph,
                  spacings.pvSm,
                  { backgroundColor: theme.secondaryBackground }
                ]}
              >
                <Text fontSize={14} appearance="secondaryText">
                  {t(
                    'Shared hosting, commonly used for phishing. Trust this app and we stop warning you.'
                  )}
                </Text>
              </View>
              {!!dapp.canBeTrustedByUser && (
                <Button
                  type="secondary"
                  text={dapp.isTrustedByUser ? t('Untrust') : t('Trust')}
                  onPress={onToggleTrust}
                  hasBottomSpacing={false}
                  testID="trust-dapp-button"
                  style={TRUST_BUTTON_STYLE}
                />
              )}
            </View>
          </View>
        )}

        {dapp.blacklisted !== 'BLACKLISTED' && !dapp.isConnected && (
          <View
            style={
              isWeb
                ? [
                    spacings.mtSm,
                    {
                      backgroundColor: theme.secondaryBackground,
                      borderRadius: BORDER_RADIUS_CARD
                    }
                  ]
                : undefined
            }
          >
            <DisguiseAsMetaMask
              dapp={dapp}
              onToggled={() => {
                close()
                onReloadDapp?.()
              }}
            />
          </View>
        )}

        {/* On mobile each connection is disconnected from its own row above */}
        {!isMobile && connectedSources.length > 0 && (
          <Button
            type="danger"
            text={t('Disconnect')}
            onPress={onPressDisconnect}
            hasBottomSpacing={false}
            style={spacings.mtSm}
          />
        )}
      </BottomSheet>

      {hasOpened && (
        // Remounted per app, so unsaved edits made for one app are never saved for the next
        <AccountSelect
          key={dapp.id}
          dappToManage={dapp}
          isOpen={isManageAccountsOpen}
          setIsOpen={setIsManageAccountsOpen}
        />
      )}
    </>
  )
}

export default React.memo(ManageApp)
