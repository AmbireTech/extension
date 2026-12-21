import React from 'react'

import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { THEME_TYPES } from '@common/styles/themeConfig'
import { openInTab } from '@common/utils/links'

const SUPPORT_URL = 'https://help.ambire.com/en'

interface Props {
  label?: string
}

/**
 * Opens the help centre in a tab. Meant to be rendered inline, inside a sentence. A pressable Text,
 * not a Text in a pressable: a view inside a Text sits on the text's baseline on iOS, above the line
 */
const SupportLink = ({ label }: Props) => {
  const { t } = useTranslation()
  const { theme, themeType } = useTheme()

  return (
    <Text
      type="label"
      color={themeType === THEME_TYPES.DARK ? theme.linkText : theme.primaryAccent}
      onPress={() => openInTab({ url: SUPPORT_URL, shouldCloseCurrentWindow: true })}
    >
      {label || t('contact Support')}
    </Text>
  )
}

export default React.memo(SupportLink)
