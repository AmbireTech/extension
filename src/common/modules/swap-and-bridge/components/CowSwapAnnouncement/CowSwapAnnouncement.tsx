import React, { memo, useCallback } from 'react'
import { View } from 'react-native'

import CowSwapLogo from '@common/assets/svg/CowSwapLogo'
import Button from '@common/components/Button'
import { HEADER_BUTTON_SIZE } from '@common/components/HeaderButton'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useCowSwapAnnouncement from '@common/modules/swap-and-bridge/hooks/useCowSwapAnnouncement'
import spacings, { SPACING } from '@common/styles/spacings'
import common, { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

// Concentric with the 36 small buttons 16 in from its edges, plus its 1px border
const CARD_RADIUS = getPillRadius(36) + SPACING + 1
const CARET_SIZE = 10
// The caret is a rotated square, so it's as wide as its diagonal
const CARET_HALF_WIDTH = Math.ceil((CARET_SIZE * Math.SQRT2) / 2)
const CARET_OVERHANG = CARET_SIZE / 2 + 1
// Floats on top of the form without pushing it down. Pulled up by the caret's
// overhang, so the caret tip sits right under the header.
const CARD_POSITION_STYLE = {
  position: 'absolute' as const,
  top: -CARET_OVERHANG,
  right: 0,
  zIndex: 10
}
// On mobile the card is the layout's `headerOverlay`, which starts at the header's bottom edge.
// Pushed down by the caret's overhang, so the caret tip sits right under the header (as on web)
const HEADER_OVERLAY_CARD_POSITION_STYLE = { ...CARD_POSITION_STYLE, top: CARET_OVERHANG }

type Props = {
  openProviderSettingsModal: () => void
  /** Whether the card is rendered as the layout's `headerOverlay`, as on mobile. */
  isHeaderOverlay?: boolean
}

/**
 * Temporary, one-time card under the Swap & Bridge header that announces the
 * CoW Swap integration. It floats on top of the form (absolutely positioned) and
 * is shown on mount (not on hover like a tooltip), so it works the same on mobile
 * and web. Its caret points to the settings (gear) button.
 *
 * On web, render it as the first child of a parent that starts right under the
 * header and is taller than the card. On mobile, pass it as the layout's
 * `headerOverlay`. In both cases the parent covers the card, because Android
 * doesn't deliver touches to children that overflow their parent.
 */
const CowSwapAnnouncement = ({ openProviderSettingsModal, isHeaderOverlay = false }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { isCowSwapAnnouncementVisible, dismissCowSwapAnnouncement } = useCowSwapAnnouncement()

  const handleOpenSettingsPress = useCallback(() => {
    dismissCowSwapAnnouncement()
    openProviderSettingsModal()
  }, [dismissCowSwapAnnouncement, openProviderSettingsModal])

  if (!isCowSwapAnnouncementVisible) return null

  // The card is aligned to the right edge of the header, same as the settings button
  const caretCenterFromRight = HEADER_BUTTON_SIZE / 2
  // Keeps the caret on the straight part of the top border instead of the rounded corner
  const topRightRadius = Math.min(CARD_RADIUS, caretCenterFromRight - CARET_HALF_WIDTH - 1)

  return (
    <View
      testID="swap-cow-swap-announcement"
      style={[
        common.shadowPrimary,
        spacings.ph,
        spacings.pv,
        isHeaderOverlay ? HEADER_OVERLAY_CARD_POSITION_STYLE : CARD_POSITION_STYLE,
        {
          backgroundColor: theme.secondaryBackground,
          borderWidth: 1,
          borderColor: theme.accentBorder,
          borderRadius: CARD_RADIUS,
          borderTopRightRadius: topRightRadius,
          width: '90%'
        }
      ]}
    >
      <View
        style={{
          position: 'absolute',
          top: -CARET_OVERHANG,
          right: caretCenterFromRight - CARET_SIZE / 2,
          width: CARET_SIZE,
          height: CARET_SIZE,
          backgroundColor: theme.secondaryBackground,
          borderLeftWidth: 1,
          borderTopWidth: 1,
          borderColor: theme.accentBorder,
          transform: [{ rotate: '45deg' }]
        }}
      />
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbMi]}>
        <CowSwapLogo width={20} height={20} />
        <Text fontSize={14} weight="semiBold" style={spacings.mlTy}>
          {t('New provider: CoW Swap')}
        </Text>
      </View>
      <Text fontSize={12} appearance="secondaryText">
        {t('Get more quotes and protection from bots.')}
      </Text>
      <View style={[flexbox.directionRow, flexbox.justifyEnd, flexbox.alignCenter, spacings.mtSm]}>
        <Button
          testID="swap-cow-swap-announcement-dismiss"
          type="ghost"
          size="small"
          text={t('Got it')}
          hasBottomSpacing={false}
          onPress={dismissCowSwapAnnouncement}
          style={spacings.mrTy}
        />
        <Button
          testID="swap-cow-swap-announcement-open-settings"
          type="primary"
          size="small"
          text={t('Open settings')}
          hasBottomSpacing={false}
          onPress={handleOpenSettingsPress}
        />
      </View>
    </View>
  )
}

export default memo(CowSwapAnnouncement)
