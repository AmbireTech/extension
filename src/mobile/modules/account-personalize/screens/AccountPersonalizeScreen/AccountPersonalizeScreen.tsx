import React, { useMemo } from 'react'
import { View } from 'react-native'

import PlusCircleIcon from '@common/assets/svg/PlusCircleIcon'
import EditAccountIcon from '@common/assets/svg/EditAccountIcon'
import RemoveAccountIcon from '@common/assets/svg/RemoveAccountIcon'
import Button from '@common/components/Button'
import DotsLoadingAnimation from '@common/components/DotsLoadingAnimation'
import Text, { getTextTypeStyle } from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import AccountsLoadingAnimation from '@common/modules/account-personalize/components/AccountsLoadingAnimation'
import PersonalizeAccountsList from '@common/modules/account-personalize/components/PersonalizeAccountsList'
import PrivacyPoolsAccountPersonalizeCard from '@common/modules/account-personalize/components/PrivacyPoolsAccountPersonalizeCard'
import useAccountPersonalize from '@common/modules/account-personalize/hooks/useAccountPersonalize'
import SafeCreateSummary from '@common/modules/auth/components/SafeCreateSummary'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import { FORWARD_NAVIGATION_STATE, WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

// As tall as the header's back button (28), also while the button is hidden
const HEADER_STYLE = { minHeight: 28 }
// 12 with its own line height: the 22 tall line of a bigger label sinks 12px text and cuts it off on iOS
const ADD_MORE_TEXT_STYLE = getTextTypeStyle('caption', 'semiBold')
// Renders nothing unless the account being named is the Safe from Safe create
const SAFE_CREATE_SUMMARY = <SafeCreateSummary />

const AccountPersonalizeScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { goToNextRoute, goToPrevRoute } = useOnboardingNavigation()
  const {
    control,
    fields,
    updatingKeysAddrs,
    alreadyAddedAddrs,
    isLoading,
    hasBackButton,
    isAdding,
    accountsToRemove,
    isRemovalOnly,
    canProceed,
    handleSaveAccountName,
    handleProceed,
    privacyPoolsAccount,
    handleSavePrivacyPoolsAccountName,
    title,
    proceedText,
    removalOnlyText,
    removalNote,
    noAccountsText,
    addMoreText
  } = useAccountPersonalize()

  const listEmpty = useMemo(
    () => (
      <Text appearance="secondaryText" style={text.center}>
        {noAccountsText}
      </Text>
    ),
    [noAccountsText]
  )

  return (
    <MobileLayoutContainer
      footer={
        !isLoading && (
          <>
            <Button
              testID="button-proceed"
              size="large"
              type={isRemovalOnly ? 'danger' : 'primary'}
              onPress={handleProceed}
              hasBottomSpacing={false}
              text={proceedText}
              disabled={!canProceed}
            />
            {!!addMoreText && (
              <Button
                testID="add-more-accounts-btn"
                type="secondary"
                text={addMoreText}
                // Adding more accounts is a step forward, even when the picker
                // is the screen this flow arrived from (hardware wallets).
                onPress={() => goToNextRoute(WEB_ROUTES.accountPicker, FORWARD_NAVIGATION_STATE)}
                disabled={isAdding}
                style={[spacings.phMi, spacings.mtSm]}
                size="smaller"
                // The long label fits the narrowest phones only at 12px
                textStyle={ADD_MORE_TEXT_STYLE}
                hasBottomSpacing={false}
                childrenPosition="left"
              >
                <PlusCircleIcon width={20} height={20} color={theme.primaryText} />
              </Button>
            )}
          </>
        )
      }
    >
      <MobileLayoutWrapperMainContent
        // The header stays, as tall as with the back button, so nothing moves once it shows up
        withBackButton={hasBackButton}
        headerStyle={HEADER_STYLE}
        onBackButtonPress={goToPrevRoute}
        title={title}
      >
        {isLoading ? (
          <View style={flexbox.alignCenter}>
            <View style={spacings.mbLg}>
              <AccountsLoadingAnimation />
            </View>
            <Text type="title" style={[text.center, spacings.mbSm]}>
              {t('Loading accounts')}
            </Text>
            <DotsLoadingAnimation />
          </View>
        ) : (
          <>
            <View testID="personalize-accounts-header" style={[flexbox.alignCenter, spacings.mbXl]}>
              {isRemovalOnly ? <RemoveAccountIcon /> : <EditAccountIcon />}
            </View>
            {!!removalOnlyText && (
              <Text appearance="secondaryText" style={[text.center, spacings.mbXl]}>
                {removalOnlyText}
              </Text>
            )}
            {privacyPoolsAccount ? (
              <PrivacyPoolsAccountPersonalizeCard
                name={privacyPoolsAccount.name}
                sourceText={privacyPoolsAccount.sourceText}
                disableEdit={isAdding}
                onSaveName={handleSavePrivacyPoolsAccountName}
              />
            ) : (
              <PersonalizeAccountsList
                fields={fields}
                updatingKeysAddrs={updatingKeysAddrs}
                alreadyAddedAddrs={alreadyAddedAddrs}
                control={control}
                accountsToRemove={accountsToRemove}
                isAdding={isAdding}
                onSaveName={handleSaveAccountName}
                removalNote={removalNote}
                ListEmptyComponent={listEmpty}
                footer={SAFE_CREATE_SUMMARY}
                style={flexbox.flex1}
              />
            )}
          </>
        )}
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(AccountPersonalizeScreen)
