import React from 'react'
import { TouchableOpacity } from 'react-native'

import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { THEME_TYPES } from '@common/styles/themeConfig'
import { openInTab } from '@common/utils/links'

const SUPPORT_URL = 'https://help.ambire.com/en'

interface Props {
  label?: string
}

/** Opens the help centre in a tab. Meant to be rendered inline, inside a sentence. */
const SupportLink = ({ label }: Props) => {
  const { t } = useTranslation()
  const { theme, themeType } = useTheme()

  return (
    <TouchableOpacity
      onPress={() => openInTab({ url: SUPPORT_URL, shouldCloseCurrentWindow: true })}
    >
      <Text
        type="label"
        color={themeType === THEME_TYPES.DARK ? theme.linkText : theme.primaryAccent}
      >
        {label || t('contact Support')}
      </Text>
    </TouchableOpacity>
  )
}

export default React.memo(SupportLink)
