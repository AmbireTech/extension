import { FC } from 'react'
import { SvgProps } from 'react-native-svg'

import DeleteIcon from '@common/assets/svg/DeleteIcon'
import EditPenIcon from '@common/assets/svg/EditPenIcon'
import ExportIcon from '@common/assets/svg/ExportIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import PublicAccountsIcon from '@common/assets/svg/PublicAccountsIcon'
import ReceiveIcon from '@common/assets/svg/ReceiveIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import SingleKeyIcon from '@common/assets/svg/SingleKeyIcon'
import SparklesOutlineIcon from '@common/assets/svg/SparklesOutlineIcon'

/** A menu option's icon and the size it is drawn at */
export type MenuIcon = { Icon: FC<SvgProps>; size: number }

/**
 * The icons of the menu options. Each fills a different share of its box, so each is drawn at
 * the size that makes its ink about 18pt, like an SF Symbol in an iOS menu.
 */
export const MENU_ICONS = {
  rename: { Icon: EditPenIcon, size: 30 },
  details: { Icon: ReceiveIcon, size: 26 },
  smartSettings: { Icon: SparklesOutlineIcon, size: 26 },
  settings: { Icon: SettingsIcon, size: 24 },
  keys: { Icon: SingleKeyIcon, size: 28 },
  owners: { Icon: PublicAccountsIcon, size: 30 },
  export: { Icon: ExportIcon, size: 28 },
  open: { Icon: OpenIcon, size: 30 },
  remove: { Icon: DeleteIcon, size: 26 }
} satisfies Record<string, MenuIcon>
