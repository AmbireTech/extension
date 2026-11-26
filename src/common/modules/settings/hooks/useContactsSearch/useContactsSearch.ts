import Fuse from 'fuse.js'
import { useMemo } from 'react'

import { getSearchableNames } from '@ambire-common/services/nameResolvers'
import useController from '@common/hooks/useController'
import useDebounce from '@common/hooks/useDebounce'
import { CONTACT_SEARCH_FUSE_OPTIONS, searchByAddressAndText } from '@common/utils/search'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectContacts = (state: AllControllersMappingType['AddressBookController']) => state.contacts
const selectDomains = (state: AllControllersMappingType['DomainsController']) => state.domains

const useContactsSearch = (search: string) => {
  const { state: contacts } = useController('AddressBookController', selectContacts)
  const { state: domains } = useController('DomainsController', selectDomains)

  const debouncedSearch = useDebounce({ value: search, delay: 350 })

  const searchableContacts = useMemo(
    () =>
      contacts.map((contact) => ({
        contact,
        name: contact.name.toLowerCase(),
        address: contact.address,
        domain: getSearchableNames(domains[contact.address]?.names)
      })),
    [contacts, domains]
  )

  const fuse = useMemo(
    () => new Fuse(searchableContacts, CONTACT_SEARCH_FUSE_OPTIONS),
    [searchableContacts]
  )

  const filteredContacts = useMemo(() => {
    if (!debouncedSearch) return contacts

    return searchByAddressAndText({ items: searchableContacts, fuse, search: debouncedSearch }).map(
      ({ contact }) => contact
    )
  }, [contacts, debouncedSearch, fuse, searchableContacts])

  const walletAccountsSourcedContacts = useMemo(
    () => filteredContacts.filter((contact) => contact.isWalletAccount),
    [filteredContacts]
  )
  const manuallyAddedContacts = useMemo(
    () => filteredContacts.filter((contact) => !contact.isWalletAccount),
    [filteredContacts]
  )

  return {
    contacts,
    /** The search value the filtering follows, for highlighting what it matched */
    debouncedSearch,
    filteredContacts,
    walletAccountsSourcedContacts,
    manuallyAddedContacts
  }
}

export default useContactsSearch
