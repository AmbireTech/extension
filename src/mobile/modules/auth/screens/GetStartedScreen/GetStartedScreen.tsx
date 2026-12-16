import React from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import ImportAccountIcon from '@common/assets/svg/ImportAccountIcon'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useGetStarted from '@common/modules/auth/hooks/useGetStarted'
import SetUpPrivacyButton from '@common/modules/privacy-setup/components/SetUpPrivacyButton'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

import getStyles from './styles'

const GetStartedScreen = () => {
  const { theme } = useTheme(getStyles)
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const { handleAuthButtonPress, isCreatingNewAccount } = useGetStarted()

  return (
    <MobileLayoutContainer>
      {/* Kept clear of the home indicator, as the footer the buttons were in used to be, so
      the two halves below the header are the same in what the user can see */}
      <MobileLayoutWrapperMainContent
        contentContainerStyle={{ paddingBottom: insets.bottom || SPACING_SM }}
      >
        <View style={flexbox.flex1}>
          {/* Only as wide as its label - the header row is not pressable as a whole */}
          <View
            style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyEnd, { height: 56 }]}
          >
            <SetUpPrivacyButton />
          </View>
          {/* The space below the header is split evenly between the logo and the buttons,
          each centered in its half */}
          <View style={[flexbox.flex1, flexbox.justifyCenter, flexbox.alignCenter, spacings.phLg]}>
            <AmbireLogoWithBackgroundAndLogotype />
            <Text style={[spacings.mtLg, text.center]} weight="medium" appearance="secondaryText">
              {t('The Web3 wallet that makes self-custody easy and secure.')}
            </Text>
          </View>
          <View style={[flexbox.flex1, flexbox.justifyCenter]}>
            <Button
              testID="create-new-account-btn"
              type="primary"
              text={t('Create new account')}
              onPress={() => handleAuthButtonPress('create-new-account')}
              disabled={isCreatingNewAccount}
              childrenPosition="left"
            >
              <AddCircularIcon
                width={24}
                height={24}
                color={theme.onAccent}
                style={spacings.mrMi}
              />
            </Button>
            <Button
              testID="import-existing-account-btn"
              type="tertiary"
              text={t('Import existing account')}
              onPress={() => handleAuthButtonPress('import-existing-account')}
              disabled={isCreatingNewAccount}
              childrenPosition="left"
              hasBottomSpacing={false}
            >
              <ImportAccountIcon
                width={24}
                height={24}
                color={theme.primaryText}
                style={spacings.mrMi}
              />
            </Button>
          </View>
        </View>
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(GetStartedScreen)
