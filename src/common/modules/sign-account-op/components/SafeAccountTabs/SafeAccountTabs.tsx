import type { FC } from 'react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import HoverablePressable from '@common/components/HoverablePressable'
import NetworkBadge from '@common/components/NetworkBadge'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import SafeNonce from '@common/modules/sign-account-op/components/SafeNonce'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { ActiveTab as SafeEip712ActiveTab } from '@common/modules/sign-account-op/components/SafeEip712Data'

// The Hashes/Parsed/Raw tabs used to be sub-tabs nested inside a single "Hashes and JSON" tab.
// They are flattened into top-level tabs here, alongside Overview, to remove that extra level.
export type SafeAccountTab = 'overview' | SafeEip712ActiveTab

const TAB_IDS: SafeAccountTab[] = ['overview', 'hashes', 'parsed', 'raw']

interface Props {
  activeTab: SafeAccountTab
  networkChainId?: bigint
  onTabChange: (tab: SafeAccountTab) => void
  variant?: 'underlined' | 'segmented'
}

const SafeAccountTabs: FC<Props> = ({
  activeTab,
  networkChainId,
  onTabChange,
  variant = 'underlined'
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const isSegmented = variant === 'segmented'

  const tabLabels: { [key in SafeAccountTab]: string } = useMemo(
    () => ({
      overview: t('Overview'),
      hashes: t('Hashes'),
      parsed: t('Parsed'),
      raw: t('Raw')
    }),
    [t]
  )

  const tabs = useMemo(
    () =>
      TAB_IDS.map((id) => ({
        id,
        label: tabLabels[id],
        onPress: () => {
          if (id !== activeTab) playHaptic('selection')
          onTabChange(id)
        }
      })),
    [tabLabels, onTabChange, activeTab]
  )

  return (
    <View
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifySpaceBetween,
        isSegmented
          ? [
              spacings.mbSm,
              {
                borderWidth: 1,
                borderColor: theme.primaryBorder,
                // A segmented control: the 40 tabs plus the 1px border above and below
                borderRadius: getPillRadius(42),
                overflow: 'hidden'
              }
            ]
          : spacings.mb
      ]}
    >
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          isSegmented ? flexbox.flex1 : spacings.mrSm,
          { flexShrink: 1, minWidth: 0 }
        ]}
      >
        {tabs.map(({ id, label, onPress }, index) => {
          const isActive = activeTab === id

          return (
            <HoverablePressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={onPress}
              style={[
                isSegmented
                  ? [
                      flexbox.flex1,
                      flexbox.center,
                      spacings.pvTy,
                      index < tabs.length - 1
                        ? { borderRightWidth: 1, borderRightColor: theme.primaryBorder }
                        : undefined,
                      {
                        minHeight: 40,
                        backgroundColor: isActive ? theme.secondaryAccent100 : 'transparent'
                      }
                    ]
                  : [
                      index < tabs.length - 1 ? spacings.mrSm : undefined,
                      {
                        borderBottomWidth: 2,
                        borderBottomColor: isActive ? theme.secondaryAccent400 : 'transparent'
                      }
                    ]
              ]}
            >
              <Text
                type="sectionHeading"
                weight={isActive ? 'semiBold' : undefined}
                color={isActive ? theme.secondaryAccent400 : theme.secondaryText}
                numberOfLines={1}
                style={isSegmented ? { flexShrink: 1, textAlign: 'center' } : { flexShrink: 1 }}
              >
                {label}
              </Text>
            </HoverablePressable>
          )
        })}
      </View>
      {!isSegmented && (
        <View style={[flexbox.directionRow, flexbox.alignCenter, { flexShrink: 0 }]}>
          <SafeNonce />
          <NetworkBadge chainId={networkChainId} withOnPrefix style={spacings.mlSm} />
        </View>
      )}
    </View>
  )
}

export default memo(SafeAccountTabs)
