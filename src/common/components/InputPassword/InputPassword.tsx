import React, { useState } from 'react'

import InvisibilityIcon from '@common/assets/svg/InvisibilityIcon'
import VisibilityIcon from '@common/assets/svg/VisibilityIcon'
import IconButton from '@common/components/IconButton'
import Input, { InputProps } from '@common/components/Input'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

interface Props extends InputProps {}

const InputPassword: React.FC<Props> = ({ onChangeText, ...rest }) => {
  const { theme } = useTheme()
  const { t } = useTranslation()
  const [secureTextEntry, setSecureTextEntry] = useState(true)

  const handleToggleSecureTextEntry = () => setSecureTextEntry(!secureTextEntry)
  const VisibilityToggleIcon = secureTextEntry ? VisibilityIcon : InvisibilityIcon

  return (
    <Input
      secureTextEntry={secureTextEntry}
      autoCorrect={false}
      childrenBeforeButtons={
        <IconButton
          size="small"
          // The field is white unless the caller fills it
          surface={
            rest.backgroundColor && rest.backgroundColor !== theme.primaryBackground
              ? 'filled'
              : 'white'
          }
          onPress={handleToggleSecureTextEntry}
          accessibilityLabel={secureTextEntry ? t('Show password') : t('Hide password')}
          style={spacings.mrTy}
          icon={<VisibilityToggleIcon width={16} height={16} color={theme.secondaryText} />}
        />
      }
      onChangeText={onChangeText}
      {...rest}
    />
  )
}

export default React.memo(InputPassword)
