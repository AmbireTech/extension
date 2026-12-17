import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'

import AvatarIcon from '@common/assets/svg/AvatarIcon'
import Avatar from '@common/components/Avatar'
import ControlOption from '@common/components/ControlOption'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import { AvatarType } from '@common/controllers/wallet-state'
import useController from '@common/hooks/useController'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useSelectedAccountColorSeed from '@common/hooks/useSelectedAccountColorSeed'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const AVATAR_TYPES: AvatarType[] = ['blockies', 'jazzicons', 'polycons']

const AvatarOption: FC<{ type: AvatarType }> = ({ type }) => {
  const {
    state: { avatarType },
    dispatch: walletStateDispatch
  } = useController('WalletStateController')
  // The selected account may be a Privacy Pools one, which has no address
  const previewAddress = useSelectedAccountColorSeed()
  const { theme } = useTheme()
  const { t } = useTranslation()
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })

  return (
    <AnimatedPressable
      key={type}
      onPress={() => {
        walletStateDispatch({
          type: 'method',
          params: {
            method: 'setAvatarType',
            args: [type]
          }
        })
      }}
      // @ts-ignore missing type, but the prop is valid
      dataSet={createGlobalTooltipDataSet({
        id: 'avatar-type-option-' + type,
        content: type.slice(0, 1).toUpperCase() + type.slice(1)
      })}
      style={{
        ...spacings.mlTy,
        ...animStyle,
        borderRadius: 20,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        borderColor: avatarType === type ? theme.primaryAccent : 'transparent'
      }}
      {...bindAnim}
    >
      <Avatar
        pfp=""
        address={previewAddress}
        size={36}
        avatarType={type}
        // Ensures that there won't be any visual glitches between the border
        // and the avatar image
        style={{ ...spacings.pr0, transform: [{ scale: 1.05 }] }}
      />
    </AnimatedPressable>
  )
}

const AvatarTypeControlOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  return (
    <ControlOption
      settingsItemId="avatarType"
      title={t(SETTINGS_ITEMS.avatarType.title)}
      description={t(SETTINGS_ITEMS.avatarType.description)}
      renderIcon={<AvatarIcon />}
      style={spacings.mbTy}
    >
      {AVATAR_TYPES.map((type) => (
        <AvatarOption key={type} type={type} />
      ))}
    </ControlOption>
  )
}

export default React.memo(AvatarTypeControlOption)
