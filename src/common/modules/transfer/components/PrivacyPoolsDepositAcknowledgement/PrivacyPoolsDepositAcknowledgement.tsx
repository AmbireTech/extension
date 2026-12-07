import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View, ViewStyle } from 'react-native'

import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Checkbox from '@common/components/Checkbox'
import DualChoiceModal from '@common/components/DualChoiceModal'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

const ANNOUNCEMENT_URL = 'https://x.com/ambire/status/2129852996456476811'

type Props = {
  isAcknowledged: boolean
  onAcknowledgedChange: (isAcknowledged: boolean) => void
  disabled?: boolean
  style?: ViewStyle
}

/**
 * The checkbox to acknowledge before sending to a Privacy Pools account, with a "Learn more" link
 * that opens a sheet with the details.
 */
const PrivacyPoolsDepositAcknowledgement = ({
  isAcknowledged,
  onAcknowledgedChange,
  disabled,
  style
}: Props) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { theme } = useTheme()
  const { ref: sheetRef, open: openSheet, close: closeSheet } = useSheetRef()

  const toggleAcknowledged = useCallback(() => {
    if (disabled) return

    onAcknowledgedChange(!isAcknowledged)
  }, [disabled, isAcknowledged, onAcknowledgedChange])

  const openDetails = useCallback(() => openSheet(), [openSheet])

  const openAnnouncement = useCallback(async () => {
    try {
      await openInTab({ url: ANNOUNCEMENT_URL })
    } catch (error) {
      console.error(error)
      addToast(t("Couldn't open the link. Please try again."), { type: 'error' })
    }
  }, [addToast, t])

  return (
    <>
      {/* Its own row instead of the checkbox's `label` or children, which take up the rest of the
      width and so can't be centered, and whose `label` toggles it on any press inside */}
      <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.alignSelfCenter, style]}>
        <Checkbox
          value={isAcknowledged}
          onValueChange={onAcknowledgedChange}
          isDisabled={disabled}
          style={spacings.mb0}
          testID="privacy-pools-deposit-acknowledgement-checkbox"
        />
        <Text shouldScale={false} appearance="secondaryText" fontSize={12}>
          <Text
            shouldScale={false}
            appearance="secondaryText"
            fontSize={12}
            onPress={toggleAcknowledged}
          >
            {t('I acknowledge the risk.')}
          </Text>{' '}
          <Text
            shouldScale={false}
            appearance="primary"
            fontSize={12}
            weight="medium"
            underline
            onPress={openDetails}
            testID="privacy-pools-deposit-acknowledgement-learn-more"
          >
            {t('Learn more')}
          </Text>
          .
        </Text>
      </View>
      <BottomSheet
        id="privacy-pools-deposit-acknowledgement"
        sheetRef={sheetRef}
        closeBottomSheet={closeSheet}
        style={{ overflow: 'hidden', maxWidth: 496, ...spacings.ph0, ...spacings.pv0 }}
        type="modal"
      >
        <DualChoiceModal
          title={t('Privacy Pools security update')}
          description={
            // Its link styled like the Gas Tank modal's "Learn more >"
            <View style={flexbox.alignStart}>
              <Text appearance="secondaryText" style={spacings.mbTy}>
                {t(
                  'You can send to your private account as usual. However, as a precaution, we recommend not keeping large balances there for long periods until we move to Privacy Pools v2. Your funds are currently not at risk.'
                )}
              </Text>
              <Pressable onPress={openAnnouncement}>
                <Text color={theme.tertiaryText} weight="medium" underline>
                  {t('Read the announcement >')}
                </Text>
              </Pressable>
            </View>
          }
          buttonsContainerStyle={flexbox.justifyCenter}
          primaryButtonText={t('Got it')}
          primaryButtonTestID="privacy-pools-deposit-acknowledgement-close-btn"
          onPrimaryButtonPress={closeSheet}
        />
      </BottomSheet>
    </>
  )
}

export default React.memo(PrivacyPoolsDepositAcknowledgement)
