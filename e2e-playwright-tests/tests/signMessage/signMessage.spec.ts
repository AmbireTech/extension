import { BA_ADDRESS, baParams, SA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

// The screen shows each word in its own element, so the joined text has no space
const READABLE_HEX_MESSAGE_TEXT = 'Hello,Ambire!'
const READABLE_HEX_MESSAGE = '0x48656c6c6f2c20416d6269726521'

// A 32-byte hash, which the wallet cannot show in a readable form
const HASH_MESSAGE = '0x9c22ff5f21f0b81b113e63f7db6da94fedef11b2119b4088b89664fb9a3cb658'
const HASH_MESSAGE_TITLE = "Warning! You can't verify what you're signing."
const HASH_MESSAGE_WARNING = 'This signature could authorize hidden transactions'

const ONE_USDC = '1000000'
const PERMIT_DEADLINE = '4102444800' // 2100-01-01
const PERMIT_INTENT = 'Authorize spending of tokens'

test.describe('signMessage', { tag: '@signMessage' }, () => {
  test.setTimeout(60000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(baParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('should sign plain message', async ({ pages }) => {
    const message = 'Hello, Ambire!'
    await pages.signMessage.signMessage(message, 'plain')
  })

  test('should sign readable hex message', async ({ pages }) => {
    await pages.signMessage.signMessage(READABLE_HEX_MESSAGE, 'hex', undefined, undefined, {
      checkBeforeSign: async (signWindow) => {
        await expect(
          signWindow.getByTestId(selectors.signMessageContent),
          'A readable hex message should show as text'
        ).toContainText(READABLE_HEX_MESSAGE_TEXT)
      }
    })
  })

  test('should sign hex message', async ({ pages }) => {
    await pages.signMessage.signMessage(HASH_MESSAGE, 'hex', undefined, undefined, {
      checkBeforeSign: async (signWindow) => {
        await expect(
          signWindow.getByText(HASH_MESSAGE_TITLE),
          'A hash message should show the cannot-verify title'
        ).toBeVisible()
        await expect(signWindow.locator('body')).toContainText(HASH_MESSAGE_WARNING)
      }
    })
  })

  test('should sign typed message', async ({ pages }) => {
    const permit = {
      domain: {
        name: 'USD Coin',
        version: '2',
        chainId: mainConstants.chainIds.ethereum,
        verifyingContract: tokens.usdc.ethereum.address
      },
      types: {
        Permit: [
          { name: 'owner', type: 'address' },
          { name: 'spender', type: 'address' },
          { name: 'value', type: 'uint256' },
          { name: 'nonce', type: 'uint256' },
          { name: 'deadline', type: 'uint256' }
        ]
      },
      primaryType: 'Permit',
      message: {
        owner: BA_ADDRESS,
        spender: SA_ADDRESS,
        value: ONE_USDC,
        nonce: '0',
        deadline: PERMIT_DEADLINE
      }
    }

    await pages.signMessage.signMessage(JSON.stringify(permit), 'typed', undefined, undefined, {
      checkBeforeSign: async (signWindow) => {
        await expect(
          signWindow.getByText(PERMIT_INTENT),
          'A USDC permit should show its intent'
        ).toBeVisible()
        const messageContent = signWindow.getByTestId(selectors.signMessageContent)
        await pages.signMessage.expectClearSigningAddressRow(messageContent, 'Spender', SA_ADDRESS)
        await pages.signMessage.expectClearSigningTokenRow(
          messageContent,
          'Max spending amount',
          '1',
          'USDC'
        )
      }
    })
  })
})
