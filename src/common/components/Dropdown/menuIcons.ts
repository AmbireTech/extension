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

/** A menu option's icon, drawn at `MENU_ICON_SIZE` */
export type MenuIcon = FC<SvgProps>

/**
 * The icons of the menu options. Every icon is drawn on the same 24 grid with the same share of
 * its box, so all of them are drawn at one size, like the SF Symbols of an iOS menu.
 */
export const MENU_ICONS = {
  rename: EditPenIcon,
  details: ReceiveIcon,
  smartSettings: SparklesOutlineIcon,
  settings: SettingsIcon,
  keys: SingleKeyIcon,
  owners: PublicAccountsIcon,
  export: ExportIcon,
  open: OpenIcon,
  remove: DeleteIcon
} satisfies Record<string, MenuIcon>
