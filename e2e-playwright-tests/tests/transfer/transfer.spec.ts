import { BA_ADDRESS, baParams, SA_ADDRESS, saParams } from 'constants/env'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { getAddress } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { expect, Page } from '@playwright/test'

import { runBatchTransferFlow, runSimpleTransferFlow } from '../../flows/transferFlow'

// A name whose address has not changed in years
const ENS_NAME = 'vitalik.eth'
const ENS_NAME_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const BURN_ERROR = 'You are trying to send tokens to a smart contract. Doing so would burn them.'
const SEND_TO_SELF_WARNING = "You're about to send funds back to yourself."
const POISONING_WARNING_START = 'Possible address poisoning'
// The fewest matching characters that the poisoning check flags, kept on purpose: the check once
// asked for 8
const POISONING_PREFIX_CHARS = 4
const POISONING_SUFFIX_CHARS = 3

const changeHexChar = (char: string) => (char === '0' ? '1' : '0')

/**
 * Returns an address that shares only the first `prefixChars` and the last `suffixChars`
 * characters with `address`, like the lookalikes that address poisoning scams use.
 */
const getLookalikeAddress = (address: string, prefixChars: number, suffixChars: number) => {
  const body = address.slice(2).toLowerCase()
  const middle = [...body.slice(prefixChars, body.length - suffixChars)].map(changeHexChar).join('')

  return getAddress(`0x${body.slice(0, prefixChars)}${middle}${body.slice(-suffixChars)}`)
}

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
    const { dashboard } = pages

    await test.step('DeFi tab shows no update before the transfer', async () => {
      await dashboard.openLoadedDashboard()
      await dashboard.openDefiTab()
      await expect(
        dashboard.defiPendingUpdateBanner,
        'the DeFi update banner before any transaction'
      ).toHaveCount(0)
    })

    await runSimpleTransferFlow({
      pages,
      sendToken: tokens.usdc.optimism,
      recipientAddress: SA_ADDRESS,
      feeToken: tokens.usdc.ethereum,
      payWithGasTank: true,
      message: 'Transfer done!',
      assertNoInitialTx: true,
      broadcast: 'mocked',
      onConfirmed: () =>
        test.step('DeFi tab shows that it updates after the transfer', async () => {
          await dashboard.openDefiTab()
          await expect(
            dashboard.defiPendingUpdateBanner,
            'the DeFi update banner after the transfer confirmed'
          ).toBeVisible()
        })
    })

    await test.step('Settings > Transaction history lists the transaction only on its network', async () => {
      await pages.dashboard.navigateToDashboard()
      await pages.settings.expectOnlyConfirmedOptimismSendInTransactionHistory()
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
    const renamedContactName = 'Renamed Address'
    const newContactAddress = SA_ADDRESS
    const sendToken = tokens.usdc.optimism

    await test.step('go to address book page', async () => {
      await pages.transfer.openAddressBookPage()
    })

    await test.step('one of your own accounts is not added as a contact', async () => {
      await pages.transfer.click(selectors.addContactFormButton)
      await pages.transfer.entertext(selectors.contactNameField, 'My own account')
      await pages.transfer.entertext(selectors.getStarted.addressEnsField, BA_ADDRESS)
      await pages.transfer.click(selectors.addToAddressBookButton)

      await expect(pages.transfer.page.getByText('Contact already added')).toBeVisible()
      await pages.transfer.waitForSheetsClosed()
    })

    await test.step('add new contact', async () => {
      await pages.transfer.click(selectors.addContactFormButton)
      await pages.transfer.entertext(selectors.contactNameField, newContactName)
      await pages.transfer.entertext(selectors.getStarted.addressEnsField, newContactAddress)
      await pages.transfer.click(selectors.addToAddressBookButton)
    })

    await test.step('newly added address should be visible in Address book section', async () => {
      await pages.transfer.assertAddedContact(newContactName, newContactAddress)
      // The own account submitted above must not have become a second contact
      await expect(pages.transfer.page.getByTestId(selectors.contactNameText)).toHaveCount(1)
    })

    await test.step('the contact is found by its name and by its address', async () => {
      // The list filters a moment after typing and starts with this one contact, so each search
      // starts from an empty list: only a working search can bring the contact back
      const expectContactFoundBy = async (search: string, whatItIs: string) => {
        await expect(
          await pages.transfer.searchContacts('No such contact'),
          'A search that matches no contact lists none'
        ).toHaveCount(0)
        await expect(
          await pages.transfer.searchContacts(search),
          `The contact is found by its ${whatItIs}`
        ).toHaveCount(1)
      }
      await expectContactFoundBy('First', 'name')
      await expectContactFoundBy(newContactAddress, 'address')
      await pages.transfer.searchContacts('')
    })

    await test.step('a renamed contact keeps its address', async () => {
      await pages.transfer.renameContact(newContactName, renamedContactName)
      await pages.transfer.assertAddedContact(renamedContactName, newContactAddress)
      await expect(pages.transfer.page.getByTestId(selectors.contactNameText)).toHaveCount(1)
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
      await pages.transfer.expectSignScreenRecipientName(signScreen, renamedContactName)
    })

    await test.step('delete the contact', async () => {
      await pages.dashboard.navigateToDashboard()
      await pages.transfer.openAddressBookPage()
      await pages.transfer.deleteContact(renamedContactName)
      await expect(pages.transfer.page.getByTestId(selectors.contactNameText)).toHaveCount(0)
    })
  })

  test('Start transfer, add contact, see its name on the sign screen', async ({ pages }) => {
    const sendToken = tokens.usdc.optimism
    const newContactName = 'First Address'
    const newContactAddress = SA_ADDRESS
    let signScreen: Page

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
      signScreen = await pages.transfer.openBatchSignScreen()
      await pages.transfer.expectSignScreenRecipientName(signScreen, newContactName)
    })

    await test.step('a rejected batch leaves no amount awaiting signature on the dashboard', async () => {
      const awaitingSignatureMark = pages.dashboard.awaitingSignatureMark(sendToken)
      await expect(awaitingSignatureMark).toBeVisible()

      await pages.dappRequest.rejectRequest(signScreen, selectors.transactionButtonReject)
      await expect(
        awaitingSignatureMark,
        'the amount of the rejected batch on the dashboard'
      ).toHaveCount(0)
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

  // The steps stay on one send form and use soft checks, so one failed check does not hide the
  // next ones. Each step sets a recipient whose result differs from the step before, so a message
  // left from the previous recipient cannot pass a check.
  test('send form checks the recipient', async ({ pages }) => {
    const { transfer } = pages
    const sendToken = tokens.usdc.base!
    const poisonedAddress = getLookalikeAddress(
      BA_ADDRESS,
      POISONING_PREFIX_CHARS,
      POISONING_SUFFIX_CHARS
    )

    await test.step('open the send form with an amount', async () => {
      await transfer.navigateToTransfer()
      await transfer.fillAmount(sendToken)
      await expect(
        transfer.addToBatchButton,
        'Add to batch is on with no recipient'
      ).toHaveAttribute('aria-disabled', 'true')
    })

    await test.step('a pasted address with spaces around it is accepted', async () => {
      await transfer.fillRecipient(`  ${BA_ADDRESS}  `)
      await expect
        .soft(transfer.addToBatchButton, 'An address with spaces around it is not accepted')
        .not.toHaveAttribute('aria-disabled', 'true')
    })

    await test.step('a token contract address shows that the tokens would burn', async () => {
      await transfer.fillRecipient(sendToken.address)
      await expect.soft(transfer.recipientMessage(BURN_ERROR)).toBeVisible()
      await expect
        .soft(transfer.addToBatchButton, 'Add to batch is on for a token contract')
        .toHaveAttribute('aria-disabled', 'true')
    })

    await test.step('an ENS name resolves to its address', async () => {
      await transfer.fillRecipient(ENS_NAME)
      await expect
        .soft(transfer.resolvedAddressPreview(ENS_NAME_ADDRESS), `${ENS_NAME} is not resolved`)
        .toBeVisible()
    })

    await test.step('a lowercase token contract address shows that the tokens would burn', async () => {
      await transfer.fillRecipient(sendToken.address.toLowerCase())
      await expect.soft(transfer.recipientMessage(BURN_ERROR)).toBeVisible()
      await expect
        .soft(transfer.addToBatchButton, 'Add to batch is on for a lowercase token contract')
        .toHaveAttribute('aria-disabled', 'true')
    })

    await test.step('the own address shows the send-to-self warning', async () => {
      await transfer.fillRecipient(SA_ADDRESS)
      await expect.soft(transfer.recipientMessage(SEND_TO_SELF_WARNING)).toBeVisible()
    })

    await test.step('a lookalike of another own account shows the poisoning warning', async () => {
      await transfer.fillRecipient(poisonedAddress)
      await expect
        .soft(transfer.recipientMessage(POISONING_WARNING_START, { exact: false }))
        .toBeVisible()
      await expect
        .soft(transfer.addToAddressBookButton, 'A lookalike address can be saved as a contact')
        .toHaveCount(0)
    })
  })
})
