import React from 'react'
import { StyleSheet, View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import BellIcon from '@common/assets/svg/BellIcon'
import LockIcon from '@common/assets/svg/LockIcon'
import NewsletterIcon from '@common/assets/svg/NewsletterIcon'
import TransactionsIcon from '@common/assets/svg/TransactionsIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Props {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  onAllow: () => void
  /** Blocked in the phone's settings, so the button opens them instead of the system prompt */
  isBlocked: boolean
}

const HERO_SIZE = 88
const ROW_ICON_SIZE = 40
/** The longer side of each row's drawing, and its line width, on screen */
const ROW_DRAWING_SIZE = 18
const ROW_STROKE_WIDTH = 1.5

/**
 * The row icons are drawn on canvases of different sizes, some with padding around the
 * drawing and some without, so the same size would draw them at different sizes and line
 * widths. Each is scaled by its drawing instead.
 */
interface RowIcon {
  Icon: React.FC<SvgProps>
  viewBox: { width: number; height: number }
  /** The longer side of the drawing inside the viewBox */
  drawingSize: number
}

const getRowIconProps = ({ viewBox, drawingSize }: RowIcon) => {
  const scale = ROW_DRAWING_SIZE / drawingSize
  return {
    width: viewBox.width * scale,
    height: viewBox.height * scale,
    strokeWidth: ROW_STROKE_WIDTH / scale
  }
}

const TRANSACTIONS_ICON: RowIcon = {
  Icon: TransactionsIcon,
  viewBox: { width: 17.5, height: 18.121 },
  drawingSize: 16
}
const NEWS_ICON: RowIcon = {
  Icon: NewsletterIcon,
  viewBox: { width: 25.5, height: 21.9 },
  drawingSize: 24
}
const PRIVACY_ICON: RowIcon = {
  Icon: LockIcon,
  viewBox: { width: 24, height: 24 },
  drawingSize: 17
}

const styles = StyleSheet.create({
  hero: {
    width: HERO_SIZE,
    height: HERO_SIZE,
    borderRadius: HERO_SIZE / 2,
    alignSelf: 'center'
  },
  rowIcon: {
    width: ROW_ICON_SIZE,
    height: ROW_ICON_SIZE,
    borderRadius: ROW_ICON_SIZE / 2
  }
})

const Row = ({
  icon,
  title,
  description
}: {
  icon: RowIcon
  title: string
  description: string
}) => {
  const { theme } = useTheme()

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbLg]}>
      <View
        style={[
          styles.rowIcon,
          flexbox.center,
          spacings.mrSm,
          { backgroundColor: theme.secondaryBackground }
        ]}
      >
        <icon.Icon {...getRowIconProps(icon)} color={theme.iconPrimary} />
      </View>
      <View style={flexbox.flex1}>
        <Text fontSize={16} weight="semiBold">
          {title}
        </Text>
        <Text fontSize={14} appearance="secondaryText" style={spacings.mtMi}>
          {description}
        </Text>
      </View>
    </View>
  )
}

/**
 * Explains notifications before the system prompt, because iOS shows that prompt only
 * once and people say yes more often when they know why they are asked. Its text is also the
 * consent to news and offers, which promotional pushes need (App Store Review Guideline 4.5.4),
 * so notifications are turned on only through it.
 */
const NotificationPermissionSheet = ({ sheetRef, closeBottomSheet, onAllow, isBlocked }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  return (
    <BottomSheet
      id="notification-permission"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
    >
      <ModalHeader handleClose={closeBottomSheet} title={t('Turn on notifications')} />
      <View
        style={[
          styles.hero,
          flexbox.center,
          spacings.mbXl,
          { backgroundColor: hexToRgba(theme.primaryAccent, 0.12) }
        ]}
      >
        <BellIcon width={44} height={44} color={theme.primaryAccent} />
      </View>
      <Row
        icon={TRANSACTIONS_ICON}
        title={t('Your transactions')}
        description={t('When one goes through or fails, even while the app is closed.')}
      />
      <Row
        icon={NEWS_ICON}
        title={t('News and offers')}
        description={t(
          'New versions, rewards and new features. You can turn off each kind in Settings.'
        )}
      />
      <Row
        icon={PRIVACY_ICON}
        title={t('Private by design')}
        description={t('Your accounts and balances stay on your phone.')}
      />
      <Button
        type="primary"
        text={isBlocked ? t('Allow notifications in Settings') : t('Allow notifications')}
        onPress={onAllow}
        style={spacings.mtTy}
      />
      <Button
        type="secondary"
        text={t('Not now')}
        onPress={closeBottomSheet}
        hasBottomSpacing={false}
      />
    </BottomSheet>
  )
}

export default React.memo(NotificationPermissionSheet)
