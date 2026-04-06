import { BA_ADDRESS, saParams } from 'constants/env'
import selectors from 'constants/selectors'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

test.describe('Address Book', { tag: '@addressBook' }, () => {
  test.setTimeout(60000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(saParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('add new contact', async ({ pages }) => {
    const testContact = 'Test Contact'
    const testContactAddress = '0x1111111111111111111111111111111111111111'

    await test.step('open Address book page from settings', async () => {
      await pages.settings.openAnySettingsPage('Address Book', '/settings/address-book')
    })

    await test.step('open add contact form', async () => {
      await pages.basePage.click(selectors.settings.addressBook.addContactButton)
    })

    await test.step('adding existing address returns error', async () => {
      await pages.basePage.entertext(selectors.settings.addressBook.addressField, BA_ADDRESS)
      await expect(
        pages.basePage.page.locator(selectors.settings.addressBook.addressAlreadyInListErrorMessage)
      ).toContainText('This address is already in your account list')
    })

    await test.step('add new test contact', async () => {
      await pages.basePage.entertext(
        selectors.settings.addressBook.contactNameField,
        'Test Contact'
      )
      await pages.basePage.entertext(
        selectors.settings.addressBook.addressField,
        testContactAddress
      )
      await expect(
        pages.basePage.page.locator(selectors.settings.addressBook.validAddressMessage)
      ).toBeVisible()

      // confirm
      await pages.basePage.click(selectors.settings.addressBook.addToAddressBookButton)
    })

    await test.step('Assert added contact', async () => {
      await pages.transfer.assertAddedContact(testContact, testContactAddress)
    })
  })
})
