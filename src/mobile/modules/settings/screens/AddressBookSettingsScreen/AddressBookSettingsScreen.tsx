import React from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import PlusCircleIcon from '@common/assets/svg/PlusCircleIcon'
import AddressBookIcon from '@common/assets/svg/AddressBookIcon'
import WalletIcon from '@common/assets/svg/WalletIcon'
import AddressBookContact from '@common/components/AddressBookContact'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
import Text from '@common/components/Text'
import TitleAndIcon from '@common/components/TitleAndIcon'
import useTheme from '@common/hooks/useTheme'
import AddContactFormModal from '@common/modules/settings/components/AddContactFormModal'
import useContactsSearch from '@common/modules/settings/hooks/useContactsSearch'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

/** A contact's row: 16 in and 12 above and below, filling its card */
const CONTACT_ROW_STYLE = { ...spacings.ph, ...spacings.pvSm, borderRadius: BORDER_RADIUS_CARD }

const ContactWrapper = ({ children }: { children: React.ReactNode }) => {
  const { theme } = useTheme()

  return (
    <View
      style={{
        // The contact row fills the card and pads itself, see `CONTACT_ROW_STYLE`
        ...spacings.mbTy,
        overflow: 'hidden',
        backgroundColor: theme.secondaryBackground,
        borderRadius: BORDER_RADIUS_CARD
      }}
    >
      {children}
    </View>
  )
}

const AddressBookSettingsScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const {
    ref: addContactFormRef,
    open: openAddContactForm,
    close: closeAddContactForm
  } = useSheetRef()
  const { control, watch } = useForm({
    defaultValues: {
      search: ''
    }
  })

  const search = watch('search')
  const {
    contacts,
    debouncedSearch,
    filteredContacts,
    walletAccountsSourcedContacts,
    manuallyAddedContacts
  } = useContactsSearch(search)

  return (
    <MobileLayoutContainer
      footer={
        <Button
          testID="add-contact-form-modal"
          text={t('Add a contact')}
          size="regular"
          onPress={openAddContactForm as any}
          childrenPosition="left"
          hasBottomSpacing={false}
          style={{ ...flexbox.alignSelfCenter, width: '100%' }}
        >
          <PlusCircleIcon width={20} height={20} color={theme.onAccent} />
        </Button>
      }
    >
      <MobileLayoutWrapperMainContent withBackButton title="Address book">
        <Search
          testID="search-contacts-input"
          placeholder={t('Search contacts')}
          control={control}
          containerStyle={spacings.mbTy}
        />
        <ScrollableWrapper style={flexbox.flex1} keyboardDismissMode="on-drag">
          {walletAccountsSourcedContacts.length > 0 ? (
            <View style={spacings.mbSm}>
              <TitleAndIcon title={t('My wallets')} icon={WalletIcon} />
              {walletAccountsSourcedContacts.map((contact) => (
                <ContactWrapper key={`${contact.address}-wallet`}>
                  <AddressBookContact
                    style={CONTACT_ROW_STYLE}
                    fontSize={16}
                    withCopy={false}
                    plainAddressMaxLength={32}
                    testID={`name-${contact.name.toLowerCase().replace(/\s+/g, '-')}`}
                    name={contact.name}
                    address={contact.address}
                    isManageable={!contact.isWalletAccount}
                    isEditable
                    searchToHighlight={debouncedSearch}
                  />
                </ContactWrapper>
              ))}
            </View>
          ) : null}
          {manuallyAddedContacts.length > 0 ? (
            <>
              <TitleAndIcon title={t('Contacts')} icon={AddressBookIcon} />
              {manuallyAddedContacts.map((contact) => (
                <ContactWrapper key={`${contact.address}-address`}>
                  <AddressBookContact
                    style={CONTACT_ROW_STYLE}
                    testID="contact-name-text"
                    withCopy={false}
                    plainAddressMaxLength={32}
                    name={contact.name}
                    address={contact.address}
                    isManageable={!contact.isWalletAccount}
                    isEditable
                    searchToHighlight={debouncedSearch}
                  />
                </ContactWrapper>
              ))}
            </>
          ) : null}
          {!contacts.length ? (
            <>
              <Text fontSize={14}>{t('Your Address Book is empty.')}</Text>
              <Text fontSize={14} style={spacings.mbXl}>
                {t('Why not add addresses you often interact with to your Address Book?')}
              </Text>
            </>
          ) : null}
          {!filteredContacts.length ? (
            <Text fontSize={14}>{t('No accounts found in your Address Book.')}</Text>
          ) : null}
        </ScrollableWrapper>
        <AddContactFormModal
          id="add-contact-form"
          sheetRef={addContactFormRef}
          closeBottomSheet={closeAddContactForm}
        />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(AddressBookSettingsScreen)
