import { BA_ADDRESS, baParams, SA_ADDRESS, saParams } from 'constants/env'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { test } from 'fixtures/pageObjects'

import { runBatchTransferFlow, runSimpleTransferFlow } from '../../flows/transferFlow'

test.describe('transfer', { tag: '@transfer' }, () => {
  test.setTimeout(120000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(baParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  // The sharedState spec sends these two for real
  test('should send a transaction and pay with the current account gas tank', async ({ pages }) => {
    await runSimpleTransferFlow({
      pages,
      sendToken: tokens.usdc.optimism,
      recipientAddress: SA_ADDRESS,
      feeToken: tokens.usdc.ethereum,
      payWithGasTank: true,
      message: 'Transfer done!',
      assertNoInitialTx: true,
      broadcast: 'mocked'
    })
  })

  test('should batch multiple transfer transactions', async ({ pages }) => {
    await runBatchTransferFlow({
      pages,
      sendToken: tokens.usdc.optimism,
      recipientAddress: SA_ADDRESS,
      broadcast: 'mocked'
    })
  })

  test("should send a transaction and pay with the current account's ERC-20 token", async ({
    pages
  }) => {
    await runSimpleTransferFlow({
      pages,
      sendToken: tokens.usdc.optimism,
      recipientAddress: SA_ADDRESS,
      feeToken: tokens.usdc.optimism,
      payWithGasTank: false,
      message: 'Transfer done!',
      assertNoInitialTx: true,
      expectFirstTimeRecipient: true,
      broadcast: 'mocked'
    })
  })

  test('add contact in address book and see its name on the sign screen', async ({ pages }) => {
    const newContactName = 'First Address'
    const newContactAddress = SA_ADDRESS
    const sendToken = tokens.usdc.optimism

    await test.step('go to address book page', async () => {
      await pages.transfer.openAddressBookPage()
    })

    await test.step('add new contact', async () => {
      await pages.transfer.click(selectors.addContactFormButton)
      await pages.transfer.entertext(selectors.contactNameField, newContactName)
      await pages.transfer.entertext(selectors.getStarted.addressEnsField, newContactAddress)
      await pages.transfer.click(selectors.addToAddressBookButton)
    })

    await test.step('newly added address should be visible in Address book section', async () => {
      await pages.transfer.assertAddedContact(newContactName, newContactAddress)
    })

    await test.step('go to dashboard', async () => {
      await pages.dashboard.navigateToDashboard()
    })

    await test.step('start send transfer', async () => {
      await pages.transfer.navigateToTransfer()
    })

    await test.step('add transfer amount', async () => {
      await pages.transfer.fillAmount(sendToken)
    })

    await test.step('add recepient address', async () => {
      await pages.transfer.fillRecipient(newContactAddress)
    })

    await test.step('sign screen shows the contact name as the recipient', async () => {
      await pages.transfer.addToBatch()
      const signScreen = await pages.transfer.openBatchSignScreen()
      await pages.transfer.expectSignScreenRecipientName(signScreen, newContactName)
    })
  })

  test('Start transfer, add contact, see its name on the sign screen', async ({ pages }) => {
    const sendToken = tokens.usdc.optimism
    const newContactName = 'First Address'
    const newContactAddress = SA_ADDRESS

    await test.step('start send transfer', async () => {
      await pages.transfer.navigateToTransfer()
    })

    await test.step('add transfer amount', async () => {
      await pages.transfer.fillAmount(sendToken)
    })

    await test.step('add unknown recepient to address book', async () => {
      await pages.transfer.addUnknownRecepientToAddressBook(newContactAddress, newContactName)
    })

    await test.step('a contact needs no hold to proceed', async () => {
      await pages.transfer.expectNoRecipientHold()
    })

    await test.step('sign screen shows the contact name as the recipient', async () => {
      await pages.transfer.addToBatch()
      const signScreen = await pages.transfer.openBatchSignScreen()
      await pages.transfer.expectSignScreenRecipientName(signScreen, newContactName)
    })
  })
})

test.describe('transfer - Smart Account', { tag: '@transfer' }, () => {
  test.setTimeout(120000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(saParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  // The BA is one of the wallet's own accounts, so the plain click also proves that no hold is asked
  test('should send a transaction and pay with its own gas tank', async ({ pages }) => {
    await runSimpleTransferFlow({
      pages,
      sendToken: tokens.usdc.base,
      recipientAddress: BA_ADDRESS,
      feeToken: tokens.usdc.ethereum,
      payWithGasTank: true,
      feePayerAddress: SA_ADDRESS,
      message: 'Transfer done!',
      assertNoInitialTx: true,
      holdProceedButton: false,
      broadcast: 'mocked'
    })
  })
})
