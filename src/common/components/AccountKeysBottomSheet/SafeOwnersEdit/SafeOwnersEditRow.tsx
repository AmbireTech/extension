import React, { useCallback } from 'react'
import { View } from 'react-native'

import CloseIcon from '@common/assets/svg/CloseIcon'
import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import SafeCreateOwnerRow from '@common/modules/auth/components/SafeCreateOwnerRow'
import { SafeOwnerDetails } from '@common/modules/auth/hooks/useSafeOwnerDetails'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

type Props = {
  owner: SafeOwnerDetails
  withTopDivider: boolean
  isRemoved: boolean
  /** False when this is the last owner left, as a Safe needs at least one */
  canRemove: boolean
  onToggleRemoval: (owner: string) => void
}

/**
 * A current owner of the Safe on the owners edit screen, with a button to remove it. A removed
 * owner stays in the list, faded, with a button to keep it after all.
 */
const SafeOwnersEditRow = ({
  owner,
  withTopDivider,
  isRemoved,
  canRemove,
  onToggleRemoval
}: Props) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)
  const isRemoveDisabled = !isRemoved && !canRemove

  const handlePress = useCallback(
    () => onToggleRemoval(owner.address),
    [onToggleRemoval, owner.address]
  )

  return (
    <View>
      {withTopDivider && <View style={styles.divider} />}
      <View style={[flexbox.directionRow, flexbox.alignCenter]}>
        <View style={[flexbox.flex1, spacings.mrTy, isRemoved && styles.removedOwner]}>
          <SafeCreateOwnerRow owner={owner} />
        </View>
        {isRemoved ? (
          <HoverablePressable
            onPress={handlePress}
            accessibilityLabel={t('Keep this owner')}
            testID={`safe-owners-edit-undo-remove-${owner.address}`}
            style={spacings.phTy}
          >
            <Text fontSize={14} weight="semiBold" appearance="primaryAccent">
              {t('Undo')}
            </Text>
          </HoverablePressable>
        ) : (
          <HoverablePressable
            onPress={handlePress}
            disabled={isRemoveDisabled}
            accessibilityLabel={t('Remove owner')}
            testID={`safe-owners-edit-remove-${owner.address}`}
            style={[styles.removeOwnerButton, isRemoveDisabled && styles.disabled]}
          >
            <CloseIcon width={12} height={12} color={theme.iconPrimary} />
          </HoverablePressable>
        )}
      </View>
    </View>
  )
}

export default React.memo(SafeOwnersEditRow)
