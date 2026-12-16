import React from 'react'
import { View } from 'react-native'

import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import ImportAccountIcon from '@common/assets/svg/ImportAccountIcon'
import Button from '@common/components/Button'
import Panel from '@common/components/Panel'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useGetStarted from '@common/modules/auth/hooks/useGetStarted'
import SetUpPrivacyButton from '@common/modules/privacy-setup/components/SetUpPrivacyButton'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'

import getStyles from './styles'

export const CARD_WIDTH = 400

const GetStartedScreen = () => {
  const { theme } = useTheme(getStyles)
  const { t } = useTranslation()
  const { handleAuthButtonPress, isCreatingNewAccount } = useGetStarted()

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      <TabLayoutWrapperMainContent>
        <Panel spacingsSize="small" type="onboarding">
          <View style={[flexbox.flex1]}>
            <View style={[flexbox.directionRow, flexbox.justifyEnd, spacings.mbMd]}>
              <SetUpPrivacyButton />
            </View>
            {/* The space below the header is split evenly between the logo and the buttons,
            each centered in its half */}
            <View style={[flexbox.flex1, flexbox.justifyCenter, flexbox.alignCenter]}>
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
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(GetStartedScreen)
