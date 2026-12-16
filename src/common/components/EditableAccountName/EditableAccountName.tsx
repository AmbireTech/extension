import React, { useCallback, useState } from 'react'
import { View } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import EditPenIcon from '@common/assets/svg/EditPenIcon'
import EditAccountNameBottomSheet from '@common/components/EditAccountNameBottomSheet'
import IconButton, { IconButtonSurface } from '@common/components/IconButton'
import Text, { Props as TextProps } from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  /** See `account` and `identity` of `EditAccountNameBottomSheet` */
  account?: Account
  identity?: React.ReactNode
  /** The name as currently stored - see `currentName` of `EditAccountNameBottomSheet` */
  name: string
  /** See `onSave` of `EditAccountNameBottomSheet` */
  onSave: (name: string) => Promise<void>
  textProps?: TextProps
  disabled?: boolean
  /** What the pencil's circle sits on. Grey by default, the personalize cards */
  buttonSurface?: IconButtonSurface
  testID?: string
}

/**
 * An account name with a pencil button next to it that opens a modal for renaming the account
 */
const EditableAccountName = ({
  account,
  identity,
  name,
  onSave,
  textProps,
  disabled,
  buttonSurface = 'filled',
  testID = 'edit-account-name'
}: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  // The sheet is mounted only while open, as some screens render one of these per account
  const [isSheetMounted, setIsSheetMounted] = useState(false)

  const openSheet = useCallback(() => setIsSheetMounted(true), [])
  const unmountSheet = useCallback(() => setIsSheetMounted(false), [])

  return (
    <View style={[flexbox.flex1, flexbox.directionRow, flexbox.alignCenter]}>
      <Text
        fontSize={16}
        appearance={name ? 'primaryText' : 'secondaryText'}
        numberOfLines={1}
        style={{ flexShrink: 1 }}
        {...textProps}
      >
        {name || t('Not labeled')}
      </Text>
      {!disabled && (
        <IconButton
          size="small"
          surface={buttonSurface}
          onPress={openSheet}
          accessibilityLabel={t('Edit account name')}
          testID={`edit-btn-for-${testID}`}
          style={spacings.mlTy}
          icon={<EditPenIcon width={16} height={16} color={theme.secondaryText} />}
        />
      )}
      {isSheetMounted && (
        <EditAccountNameBottomSheet
          account={account}
          identity={identity}
          currentName={name}
          onSave={onSave}
          onClosed={unmountSheet}
          testID={testID}
        />
      )}
    </View>
  )
}

export default React.memo(EditableAccountName)
