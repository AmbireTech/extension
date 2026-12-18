import React, { useMemo } from 'react'
import { View } from 'react-native'

import { Hex } from '@ambire-common/interfaces/hex'
import PlusIcon from '@common/assets/svg/PlusIcon'
import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import SafeApprovalsNeeded from '@common/modules/auth/components/SafeApprovalsNeeded'
import SafeCreateOwnerField from '@common/modules/auth/components/SafeCreateOwnerField'
import SafeCreateSectionLabel from '@common/modules/auth/components/SafeCreateSectionLabel'
import useSafeCreate from '@common/modules/auth/hooks/useSafeCreate'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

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
      <SafeApprovalsNeeded
        ownersCount={ownersCount}
        requiredConfirmations={requiredConfirmations}
        canDecrease={canDecreaseRequiredConfirmations}
        canIncrease={canIncreaseRequiredConfirmations}
        onDecrease={handleDecreaseRequiredConfirmations}
        onIncrease={handleIncreaseRequiredConfirmations}
        testIDPrefix="safe-create"
      />
    </View>
  )
}

export default React.memo(SafeCreateForm)
