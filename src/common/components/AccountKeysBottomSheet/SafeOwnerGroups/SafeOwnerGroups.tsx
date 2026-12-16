import React, { ReactNode, useCallback, useMemo } from 'react'
import { View } from 'react-native'

import { Hex } from '@ambire-common/interfaces/hex'
import { SafeOwnerGroup } from '@ambire-common/libs/safe/ownerChanges'
import SafeOwnerGroupHeader from '@common/components/AccountKeysBottomSheet/SafeOwnerGroupHeader'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import useSafeOwnerDetails from '@common/modules/auth/hooks/useSafeOwnerDetails'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

type Props = {
  groups: SafeOwnerGroup[]
  /** Renders the row of an owner, without a card of its own, as the group is its card */
  renderOwner: (ownerAddr: string) => ReactNode
  /** Opens the owners edit screen of the group. No edit row when left out */
  onEditPress?: (group: SafeOwnerGroup) => void
}

type GroupProps = {
  group: SafeOwnerGroup
  renderOwner: Props['renderOwner']
  onEditPress?: Props['onEditPress']
}

const SafeOwnerGroupCard = ({ group, renderOwner, onEditPress }: GroupProps) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const getOwnerDetails = useSafeOwnerDetails()
  // Changing the owners starts with a signature of one of them, so one must be in the wallet
  const canEdit = useMemo(
    () => group.owners.some((owner) => getOwnerDetails(owner as Hex).canSign),
    [group.owners, getOwnerDetails]
  )
  const handleEditPress = useCallback(() => onEditPress?.(group), [onEditPress, group])
  // The same hover as the owner rows above it
  const [bindEditAnim, editAnimStyle] = useCustomHover({
    property: 'backgroundColor',
    values: { from: theme.secondaryBackground, to: theme.hoverBackground }
  })

  const divider = <View style={{ height: 1, backgroundColor: theme.secondaryBorder }} />

  return (
    // One card for the group, with its owners as rows in it, as a group of settings rows
    <View
      style={[
        spacings.mbSm,
        {
          borderRadius: BORDER_RADIUS_PRIMARY,
          overflow: 'hidden',
          backgroundColor: theme.secondaryBackground
        }
      ]}
      testID={`safe-owner-group-${group.chainIds.join('-')}`}
    >
      <SafeOwnerGroupHeader
        group={group}
        style={[spacings.phSm, spacings.pvSm, { backgroundColor: theme.hoverBackground }]}
      />
      {group.owners.map((owner, index) => (
        <React.Fragment key={owner}>
          {!!index && divider}
          {renderOwner(owner)}
        </React.Fragment>
      ))}
      {!!onEditPress && divider}
      {!!onEditPress && canEdit && (
        <AnimatedPressable
          {...bindEditAnim}
          onPress={handleEditPress}
          style={[flexbox.center, spacings.pvSm, editAnimStyle]}
          testID={`safe-owner-group-edit-${group.chainIds.join('-')}`}
        >
          <Text fontSize={14} weight="semiBold" appearance="primaryAccent">
            {t('Edit owners')}
          </Text>
        </AnimatedPressable>
      )}
      {!!onEditPress && !canEdit && (
        <Text
          fontSize={12}
          appearance="secondaryText"
          style={[spacings.phSm, spacings.pvSm, text.center]}
        >
          {t('Import one of these owners to change them.')}
        </Text>
      )}
    </View>
  )
}

const MemoizedSafeOwnerGroupCard = React.memo(SafeOwnerGroupCard)

/**
 * The owners of a Safe, grouped by the networks where the Safe has the same owners and the
 * same approvals needed. Most Safes have one group. Networks where the Safe is not active yet
 * are not shown: they are activated with their own settings and can't be changed before that.
 */
const SafeOwnerGroups = ({ groups, renderOwner, onEditPress }: Props) => (
  <View>
    {groups.map((group) => (
      <MemoizedSafeOwnerGroupCard
        key={group.chainIds.join('-')}
        group={group}
        renderOwner={renderOwner}
        onEditPress={onEditPress}
      />
    ))}
  </View>
)

export default React.memo(SafeOwnerGroups)
