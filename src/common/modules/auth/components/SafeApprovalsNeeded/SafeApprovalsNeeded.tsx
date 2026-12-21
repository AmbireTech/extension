import React, { useCallback, useMemo } from 'react'
import { View, ViewStyle } from 'react-native'

import PlusIcon from '@common/assets/svg/PlusIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles, { STEPPER_ICON_SIZE } from './styles'

type Props = {
  ownersCount: number
  requiredConfirmations: number
  canDecrease: boolean
  canIncrease: boolean
  onDecrease: () => void
  onIncrease: () => void
  /** What the Safe has now, shown next to the new value when they differ (when editing a Safe) */
  previous?: { requiredConfirmations: number; ownersCount: number }
  /** Prefixes the test ids, e.g. `safe-create` */
  testIDPrefix: string
  /** Turns the card grey inside a sheet, as it is white on the page */
  style?: ViewStyle
}

/**
 * The card where the user picks how many owners must approve each transaction of a Safe, with
 * a sentence that explains the picked value. Used when creating a Safe and editing its owners.
 */
const SafeApprovalsNeeded = ({
  ownersCount,
  requiredConfirmations,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
  previous,
  testIDPrefix,
  style
}: Props) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)

  const description = useMemo(() => {
    if (!ownersCount) return t('Add at least one owner first.')
    if (ownersCount === 1) return t('The only owner must approve each transaction.')

    const translationParams = { requiredConfirmations, ownersCount }
    if (requiredConfirmations === ownersCount)
      return t('All {{ownersCount}} owners must approve each transaction.', translationParams)

    return t(
      'Any {{requiredConfirmations}} of the {{ownersCount}} owners must approve each transaction.',
      translationParams
    )
  }, [ownersCount, requiredConfirmations, t])

  const handleDecrease = useCallback(() => {
    playHaptic('selection')
    onDecrease()
  }, [onDecrease])
  const handleIncrease = useCallback(() => {
    playHaptic('selection')
    onIncrease()
  }, [onIncrease])

  const isChanged =
    !!previous &&
    (previous.requiredConfirmations !== requiredConfirmations ||
      previous.ownersCount !== ownersCount)

  return (
    <View style={[styles.card, style]}>
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}>
        <View style={[flexbox.flex1, spacings.mrSm]}>
          <Text
            fontSize={14}
            weight="semiBold"
            appearance={ownersCount ? 'primaryText' : 'tertiaryText'}
            testID={`${testIDPrefix}-required-confirmations`}
          >
            {ownersCount
              ? t('{{requiredConfirmations}} of {{ownersCount}} owners', {
                  requiredConfirmations,
                  ownersCount
                })
              : t('No owners yet')}
          </Text>
          {isChanged && (
            <Text fontSize={12} appearance="secondaryText">
              {t('Now {{requiredConfirmations}} of {{ownersCount}}', previous)}
            </Text>
          )}
        </View>
        <View style={styles.stepper}>
          <HoverablePressable
            onPress={handleDecrease}
            disabled={!canDecrease}
            style={[styles.stepperButton, !canDecrease && styles.stepperButtonDisabled]}
            accessibilityLabel={t('Decrease required confirmations')}
            testID={`${testIDPrefix}-decrease-confirmations`}
          >
            {/* There is no minus icon in src/common/assets/svg, so a bar drawn like the plus
            icon's stands in for it - a text minus sign sits off center on iOS */}
            <View style={styles.minusSign}>
              <View style={styles.minusSignBar} />
            </View>
          </HoverablePressable>
          <View style={styles.stepperDivider} />
          <HoverablePressable
            onPress={handleIncrease}
            disabled={!canIncrease}
            style={[styles.stepperButton, !canIncrease && styles.stepperButtonDisabled]}
            accessibilityLabel={t('Increase required confirmations')}
            testID={`${testIDPrefix}-increase-confirmations`}
          >
            <PlusIcon
              width={STEPPER_ICON_SIZE}
              height={STEPPER_ICON_SIZE}
              color={theme.primaryText}
            />
          </HoverablePressable>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}>
        <InfoIcon width={18} height={18} color={theme.iconPrimary} />
        <Text fontSize={14} appearance="secondaryText" style={[flexbox.flex1, spacings.mlSm]}>
          {description}
        </Text>
      </View>
    </View>
  )
}

export default React.memo(SafeApprovalsNeeded)
