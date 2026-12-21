import React, { FC, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { SvgProps } from 'react-native-svg'

import ListRow, { ListRowProps } from '@common/components/ListRow'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { ROUTES } from '@common/modules/router/constants/common'
import { openInTab } from '@common/utils/links'

const ICON_SIZE = 24

interface Props extends Pick<ListRowProps, 'hasSeparator' | 'testID'> {
  label: string
  /** A route, or a URL when `isExternal` */
  path: string
  Icon?: FC<SvgProps>
  isExternal?: boolean
}

/** A row of the menu that opens a settings page, or a link out of Ambire */
const SettingsMenuRow = ({ label, path, Icon, isExternal, hasSeparator, testID }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { navigate } = useNavigation()
  const { addToast } = useToast()
  const isDisabled = !isExternal && !Object.values(ROUTES).includes(path)

  const handlePress = useCallback(async () => {
    if (!isExternal) {
      navigate(path)
      return
    }

    try {
      await openInTab({ url: path })
    } catch {
      addToast(t("Couldn't open link"), { type: 'error' })
    }
  }, [addToast, isExternal, navigate, path, t])

  return (
    <ListRow
      title={t(label)}
      icon={!!Icon && <Icon width={ICON_SIZE} height={ICON_SIZE} color={theme.iconPrimary} />}
      accessory={isExternal ? 'open' : 'chevron'}
      onPress={handlePress}
      disabled={isDisabled}
      hasSeparator={hasSeparator}
      testID={testID}
    />
  )
}

export default React.memo(SettingsMenuRow)
