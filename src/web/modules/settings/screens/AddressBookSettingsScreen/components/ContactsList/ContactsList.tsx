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
import useWindowSize from '@common/hooks/useWindowSize'
import AddContactFormModal from '@common/modules/settings/components/AddContactFormModal'
import useContactsSearch from '@common/modules/settings/hooks/useContactsSearch'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import SettingsPageHeader from '@web/modules/settings/components/SettingsPageHeader'

/** A contact's row: 16 in and 12 above and below, filling its card */
const CONTACT_ROW_STYLE = { ...spacings.ph, ...spacings.pvSm, borderRadius: BORDER_RADIUS_CARD }

export const ContactWrapper = ({ children }: { children: React.ReactNode }) => {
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

const ContactsList = () => {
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

  const { maxWidthSize } = useWindowSize()
  const isWidthS = maxWidthSize('s')
  // The title, the search and the action only fit on one row above this width.
  // Below it the header stacks and both take the full width of their own row
  const isHeaderRow = maxWidthSize('l')

  return (
    <>
      <SettingsPageHeader title="Address Book">
        <>
          <Search
            testID="search-contacts-input"
            placeholder={t('Search contacts')}
            autoFocus
            control={control}
            containerStyle={
              isHeaderRow
                ? { width: isWidthS ? 320 : 200, ...spacings.mlSm, ...spacings.mrSm }
                : { width: '100%', ...spacings.mbTy }
            }
          />
          <Button
            testID="add-contact-form-modal"
            text={t('Add a contact')}
            type="primary"
            size="smaller"
            textStyle={{ fontSize: 12 }}
            style={[spacings.phSm, { height: 40 }, !isHeaderRow && { width: '100%' }]}
            hasBottomSpacing={false}
            onPress={openAddContactForm as any}
            submitOnEnter={false}
            childrenPosition="left"
          >
            <PlusCircleIcon color={theme.onAccent} width={20} height={20} />
          </Button>
        </>
      </SettingsPageHeader>
      <ScrollableWrapper style={flexbox.flex1}>
        {walletAccountsSourcedContacts.length > 0 ? (
          <View style={spacings.mb2Xl}>
            <TitleAndIcon title={t('My wallets')} icon={WalletIcon} />
            {walletAccountsSourcedContacts.map((contact) => (
              <ContactWrapper
                key={`${contact.address}-${!contact.isWalletAccount ? 'wallet' : 'address'}`}
              >
                <AddressBookContact
                  style={CONTACT_ROW_STYLE}
                  fontSize={16}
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
              <ContactWrapper
                key={`${contact.address}-${!contact.isWalletAccount ? 'wallet' : 'address'}`}
              >
                <AddressBookContact
                  style={CONTACT_ROW_STYLE}
                  testID="contact-name-text"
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
    </>
  )
}

export default ContactsList
