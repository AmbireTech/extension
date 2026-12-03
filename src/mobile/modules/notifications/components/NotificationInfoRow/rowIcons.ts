import LockIcon from '@common/assets/svg/LockIcon'
import NewsletterIcon from '@common/assets/svg/NewsletterIcon'
import SignedMessageIcon from '@common/assets/svg/SignedMessageIcon'
import SwapAndBridgeIcon from '@common/assets/svg/SwapAndBridgeIcon'
import TimeIcon from '@common/assets/svg/TimeIcon'
import TransactionsIcon from '@common/assets/svg/TransactionsIcon'

import type { NotificationInfoRowIcon } from './NotificationInfoRow'

/** The icons of NotificationInfoRow, each with the size of its drawing in its viewBox */
export const TRANSACTIONS_ICON: NotificationInfoRowIcon = {
  Icon: TransactionsIcon,
  viewBox: { width: 17.5, height: 18.121 },
  drawingSize: 16
}
export const NEWS_ICON: NotificationInfoRowIcon = {
  Icon: NewsletterIcon,
  viewBox: { width: 25.5, height: 21.9 },
  drawingSize: 24
}
export const PRIVACY_ICON: NotificationInfoRowIcon = {
  Icon: LockIcon,
  viewBox: { width: 24, height: 24 },
  drawingSize: 17
}
export const SAFE_SIGNATURES_ICON: NotificationInfoRowIcon = {
  Icon: SignedMessageIcon,
  viewBox: { width: 24, height: 24 },
  drawingSize: 18
}
export const TIME_ICON: NotificationInfoRowIcon = {
  Icon: TimeIcon,
  viewBox: { width: 28, height: 28 },
  drawingSize: 20.7
}
export const BRIDGES_ICON: NotificationInfoRowIcon = {
  Icon: SwapAndBridgeIcon,
  viewBox: { width: 24, height: 24 },
  drawingSize: 21.5
}
