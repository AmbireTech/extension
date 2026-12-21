import { nanoid } from 'nanoid'
import React, { useMemo } from 'react'
import { View, ViewStyle } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import SafeLogo, { SAFE_ICON_INLINE_SCALE } from '@common/assets/svg/SafeLogo'
import SingleKeyIcon from '@common/assets/svg/SingleKeyIcon'
import EyeIcon from '@common/assets/svg/EyeIcon'
import AccountKeyIcon from '@common/components/AccountKeyIcon'
import Badge, { BADGE_HEIGHT } from '@common/components/Badge'
import BADGE_PRESETS from '@common/components/BadgeWithPreset/presets'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { SPACING_MI, SPACING_TY } from '@common/styles/spacings'
import { getPillRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

const LEADING_ICON_SIZE = 16
const KEY_TYPE_ICON_SIZE = 14
const SEGMENT_PADDING_LEFT = 6
const SEGMENT_ICON_GAP = 3

/** The name of each kind of key on the badge, in words that a user new to wallets understands */
const KEY_TYPE_NAMES: { [type in Key['type']]: string } = {
  internal: 'Private key',
  ledger: 'Ledger',
  trezor: 'Trezor',
  ambire: 'Ambire Ice',
  onekey: 'OneKey',
  lattice: 'GridPlus',
  qr: 'QR-based',
  nfc: 'NFC card',
  pq1: 'PQ1'
}

/** Named only, as their icon would be the key icon that the badge already starts with */
const KEY_TYPES_WITHOUT_ICON: Key['type'][] = ['internal', 'pq1']

interface Props {
  account: Account
  /** The account's own keystore keys, so a list of rows subscribes to them only once */
  accountKeys: Pick<Key, 'type'>[]
  /** On the accent tint of a selected row, where the see-through grey of the view-only badge fades */
  isOnSelectedRow?: boolean
}

/** Tells the user that the account has no keys to sign with, so it is view-only */
const ViewOnlyBadge = React.memo(({ style }: { style?: ViewStyle }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const tooltipId = useMemo(() => nanoid(6), [])

  return (
    <View
      dataSet={
        isWeb
          ? createGlobalTooltipDataSet({
              id: tooltipId,
              content: t(BADGE_PRESETS['view-only'].tooltipText)
            })
          : undefined
      }
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        {
          height: BADGE_HEIGHT,
          borderRadius: getPillRadius(BADGE_HEIGHT),
          // The grey of a default badge
          backgroundColor: theme.fill,
          overflow: 'hidden'
        },
        style
      ]}
    >
      {/* The eye in place of the key icon, in a cell of its own like the key's */}
      <View
        style={[
          flexbox.alignCenter,
          flexbox.justifyCenter,
          {
            alignSelf: 'stretch',
            paddingHorizontal: SPACING_MI,
            backgroundColor: hexToRgba(theme.secondaryText, 0.12)
          }
        ]}
      >
        <EyeIcon width={LEADING_ICON_SIZE} height={LEADING_ICON_SIZE} color={theme.secondaryText} />
      </View>
      <Text
        fontSize={12}
        weight="medium"
        color={theme.secondaryText}
        style={{ paddingLeft: SEGMENT_PADDING_LEFT, paddingRight: SPACING_TY }}
      >
        {t('View-only')}
      </Text>
    </View>
  )
})

/**
 * Tells the user which kinds of keys can sign for the account, in a single badge that starts
 * with a key icon and names each kind. Without keys, it tells that the account is view-only.
 */
const AccountKeysBadge = ({ account, accountKeys, isOnSelectedRow = false }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const keyTypes = useMemo(() => {
    const types = Array.from(new Set(accountKeys.map((key) => key.type)))

    // A private key can sign for the account on its own, so the other kinds add nothing
    return types.includes('internal') ? ['internal' as const] : types
  }, [accountKeys])

  if (account.safeCreation) {
    const safeIconSize = LEADING_ICON_SIZE * SAFE_ICON_INLINE_SCALE

    return (
      <Badge text="Safe" type="secondaryAccent" isIconLeading>
        <SafeLogo width={safeIconSize} height={safeIconSize} />
      </Badge>
    )
  }

  if (!keyTypes.length)
    return (
      <ViewOnlyBadge
        // Solid like the balance badge next to it
        style={isOnSelectedRow ? { backgroundColor: theme.primaryBackground } : undefined}
      />
    )

  const segmentDividerColor = hexToRgba(theme.secondaryAccent400, 0.3)

  return (
    <View
      style={[
        flexbox.directionRow,
        {
          height: BADGE_HEIGHT,
          maxWidth: '100%',
          borderRadius: getPillRadius(BADGE_HEIGHT),
          overflow: 'hidden',
          backgroundColor: theme.secondaryAccent100
        }
      ]}
    >
      {/* Darker than the rest, so the key icon reads as what the names after it are */}
      <View
        style={[
          flexbox.alignCenter,
          flexbox.justifyCenter,
          {
            paddingLeft: SEGMENT_PADDING_LEFT,
            paddingRight: SPACING_MI,
            backgroundColor: hexToRgba(theme.secondaryAccent400, 0.12)
          }
        ]}
      >
        <SingleKeyIcon
          width={LEADING_ICON_SIZE}
          height={LEADING_ICON_SIZE}
          color={theme.secondaryAccent400}
        />
      </View>
      {keyTypes.map((type, index) => (
        <React.Fragment key={type}>
          {/* A view rather than a border, as per-side borders can leave stray lines on native */}
          {!!index && <View style={{ width: 1, backgroundColor: segmentDividerColor }} />}
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              {
                flexShrink: 1,
                columnGap: SEGMENT_ICON_GAP,
                paddingLeft: SEGMENT_PADDING_LEFT,
                paddingRight: SPACING_TY
              }
            ]}
          >
            {!KEY_TYPES_WITHOUT_ICON.includes(type) && (
              <AccountKeyIcon
                type={type}
                color={theme.secondaryAccent400}
                iconSize={KEY_TYPE_ICON_SIZE}
              />
            )}
            <Text
              fontSize={12}
              weight="semiBold"
              color={theme.secondaryAccent400}
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {t(KEY_TYPE_NAMES[type])}
            </Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  )
}

export { ViewOnlyBadge }
export default React.memo(AccountKeysBadge)
