import React, { useMemo } from 'react'
import { View } from 'react-native'

import { Hex } from '@ambire-common/interfaces/hex'
import PlusIcon from '@common/assets/svg/PlusIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import SafeCreateOwnerField from '@common/modules/auth/components/SafeCreateOwnerField'
import SafeCreateSectionLabel from '@common/modules/auth/components/SafeCreateSectionLabel'
import useSafeCreate from '@common/modules/auth/hooks/useSafeCreate'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles, { STEPPER_ICON_SIZE } from './styles'

type Props = Pick<
  ReturnType<typeof useSafeCreate>,
  | 'control'
  | 'setValue'
  | 'trigger'
  | 'ownerFields'
  | 'addOwnerField'
  | 'canAddOwnerField'
  | 'removeOwnerField'
  | 'ownerFieldValidations'
  | 'ownerAddressesByField'
  | 'ownersCount'
  | 'requiredConfirmations'
  | 'canDecreaseRequiredConfirmations'
  | 'canIncreaseRequiredConfirmations'
  | 'handleDecreaseRequiredConfirmations'
  | 'handleIncreaseRequiredConfirmations'
>

const SafeCreateForm = ({
  control,
  setValue,
  trigger,
  ownerFields,
  addOwnerField,
  canAddOwnerField,
  removeOwnerField,
  ownerFieldValidations,
  ownerAddressesByField,
  ownersCount,
  requiredConfirmations,
  canDecreaseRequiredConfirmations,
  canIncreaseRequiredConfirmations,
  handleDecreaseRequiredConfirmations,
  handleIncreaseRequiredConfirmations
}: Props) => {
  const { t } = useTranslation()
  const { styles, theme } = useTheme(getStyles)

  // Each field leaves out the owners entered in the other fields, but not its own
  const hiddenAddressesByField = useMemo(
    () =>
      ownerAddressesByField.map((_, index) =>
        ownerAddressesByField.filter(
          (address, otherIndex): address is Hex => !!address && otherIndex !== index
        )
      ),
    [ownerAddressesByField]
  )

  const confirmationsDescription = useMemo(() => {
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

  return (
    <View>
      <SafeCreateSectionLabel>
        {ownersCount ? t('Owners · {{ownersCount}}', { ownersCount }) : t('Owners')}
      </SafeCreateSectionLabel>
      <View style={styles.card}>
        {ownerFields.map((field, index) => (
          <SafeCreateOwnerField
            key={field.id}
            control={control}
            setValue={setValue}
            trigger={trigger}
            index={index}
            onRemove={removeOwnerField}
            overwriteValidation={ownerFieldValidations[index] ?? null}
            hiddenAddresses={hiddenAddressesByField[index] ?? []}
          />
        ))}
        {/* Under the owners, so the new field shows up where the user just clicked and the
        button moves down with it. Unusable while a field still has no owner */}
        <HoverablePressable
          testID="safe-create-add-owner"
          onPress={addOwnerField}
          disabled={!canAddOwnerField}
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            spacings.pvSm,
            !canAddOwnerField && styles.addOwnerDisabled
          ]}
        >
          <View style={styles.addOwnerIcon}>
            <PlusIcon width={18} height={18} color={theme.primaryAccent} />
          </View>
          <Text fontSize={14} weight="semiBold" appearance="primaryAccent" style={spacings.mlSm}>
            {t('Add owner')}
          </Text>
        </HoverablePressable>
      </View>
      <Text fontSize={14} appearance="secondaryText" style={spacings.mtTy}>
        {t('Owners can be your own accounts, a hardware wallet, or someone you trust.')}
      </Text>

      <SafeCreateSectionLabel>{t('Approvals needed')}</SafeCreateSectionLabel>
      <View style={styles.card}>
        <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}>
          <Text
            fontSize={14}
            weight="semiBold"
            appearance={ownersCount ? 'primaryText' : 'tertiaryText'}
            style={[flexbox.flex1, spacings.mrSm]}
            testID="safe-create-required-confirmations"
          >
            {ownersCount
              ? t('{{requiredConfirmations}} of {{ownersCount}} owners', {
                  requiredConfirmations,
                  ownersCount
                })
              : t('No owners yet')}
          </Text>
          <View style={styles.stepper}>
            <HoverablePressable
              onPress={handleDecreaseRequiredConfirmations}
              disabled={!canDecreaseRequiredConfirmations}
              style={[
                styles.stepperButton,
                !canDecreaseRequiredConfirmations && styles.stepperButtonDisabled
              ]}
              accessibilityLabel={t('Decrease required confirmations')}
              testID="safe-create-decrease-confirmations"
            >
              {/* There is no minus icon in src/common/assets/svg, so a bar drawn like the plus
              icon's stands in for it - a text minus sign sits off center on iOS */}
              <View style={styles.minusSign}>
                <View style={styles.minusSignBar} />
              </View>
            </HoverablePressable>
            <View style={styles.stepperDivider} />
            <HoverablePressable
              onPress={handleIncreaseRequiredConfirmations}
              disabled={!canIncreaseRequiredConfirmations}
              style={[
                styles.stepperButton,
                !canIncreaseRequiredConfirmations && styles.stepperButtonDisabled
              ]}
              accessibilityLabel={t('Increase required confirmations')}
              testID="safe-create-increase-confirmations"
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
          <Text fontSize={14} appearance="secondaryText" style={[flexbox.flex1, spacings.mlTy]}>
            {confirmationsDescription}
          </Text>
        </View>
      </View>
    </View>
  )
}

export default React.memo(SafeCreateForm)
