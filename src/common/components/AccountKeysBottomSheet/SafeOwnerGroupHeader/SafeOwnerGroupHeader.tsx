import React from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import { SafeOwnerGroup } from '@ambire-common/libs/safe/ownerChanges'
import SafeOwnerGroupNetworks from '@common/components/AccountKeysBottomSheet/SafeOwnerGroupNetworks'
import Badge from '@common/components/Badge'
import { useTranslation } from '@common/config/localization'
import flexbox from '@common/styles/utils/flexbox'

import type { TFunction } from 'i18next'

type Props = {
  group: SafeOwnerGroup
  /** Shown on the right in place of how many owners must approve */
  rightContent?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

/** How many of a Safe's owners must approve each transaction, e.g. "2 of 3 must approve" */
const getApprovalsText = (t: TFunction, { owners, threshold }: SafeOwnerGroup) => {
  if (owners.length === 1) return t('Only owner approves')

  return t('{{threshold}} of {{count}} must approve', { threshold, count: owners.length })
}

/**
 * What a group of Safe owners applies to: the icons of its networks and how many of its
 * owners must approve each transaction there, unless `rightContent` takes its place. Heads
 * the group in the owners list and on its edit screen.
 */
const SafeOwnerGroupHeader = ({ group, rightContent, style }: Props) => {
  const { t } = useTranslation()

  return (
    <View style={[flexbox.directionRow, flexbox.justifySpaceBetween, style]}>
      {rightContent ?? <Badge type="info" text={getApprovalsText(t, group)} />}
      <SafeOwnerGroupNetworks chainIds={group.chainIds} />
    </View>
  )
}

export default React.memo(SafeOwnerGroupHeader)
