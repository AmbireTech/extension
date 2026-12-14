import { BA_ADDRESS, baParams, SA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { Interface, ZeroAddress } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

import { PageManager } from '../../pages/utils/page_instances'
import { rejectRequest } from '../../utils/requestWindow'

const PERMIT_2_ADDRESS = '0x000000000022D473030F116dDEE9F6B43aC78BA3'
const ONE_USDC = '1000000'
const PERMIT_DEADLINE = '4102444800' // 2100-01-01

const NO_RECIPIENT_WARNING =
  'This request does not say who receives the tokens. Whoever submits it decides where the tokens go.'
const CHAIN_MISMATCH_ERROR = 'does not match'

const USER_REJECTED_OUTCOME = {
  status: 'rejected',
  code: mainConstants.dappErrorCodes.userRejected
}

const ERC20_INTERFACE = new Interface(['function approve(address spender, uint256 amount)'])

const getPermitWitnessTransferFrom = (chainId: number, token: string) => ({
  domain: { name: 'Permit2', chainId, verifyingContract: PERMIT_2_ADDRESS },
  types: {
    EIP712Domain: [
      { name: 'name', type: 'string' },
      { name: 'chainId', type: 'uint256' },
      { name: 'verifyingContract', type: 'address' }
    ],
    PermitWitnessTransferFrom: [
      { name: 'permitted', type: 'TokenPermissions' },
      { name: 'spender', type: 'address' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
      { name: 'witness', type: 'ExampleWitness' }
    ],
    TokenPermissions: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' }
    ],
    ExampleWitness: [{ name: 'recipient', type: 'address' }]
  },
  primaryType: 'PermitWitnessTransferFrom',
  message: {
    permitted: { token, amount: ONE_USDC },
    spender: SA_ADDRESS,
    nonce: '0',
    deadline: PERMIT_DEADLINE,
    witness: { recipient: ZeroAddress }
  }
})

let sharedPages: PageManager

// One session for all tests, as each test rejects its request and leaves nothing behind
test.describe('dappSignatureDisplay', { tag: '@dappSignatureDisplay' }, () => {
  test.describe.configure({ mode: 'default' })

  test.beforeAll(async ({ pages }) => {
    await pages.initWithStorage(baParams)
    await pages.stubDapp.open()
    await pages.stubDapp.connect(mainConstants.chainIds.base)
    sharedPages = pages
  })

  test('warns when a Permit2 signature names no recipient', async () => {
    const requestId = 'permit2-no-recipient'
    const typedData = getPermitWitnessTransferFrom(
      mainConstants.chainIds.base,
      tokens.usdc.base.address
    )
    const requestWindow = await sharedPages.stubDapp.sendRequest(
      requestId,
      'eth_signTypedData_v4',
      [BA_ADDRESS, JSON.stringify(typedData)]
    )

    await expect(requestWindow.getByTestId(selectors.signMessageButton)).toBeVisible()
    await expect(requestWindow.locator('body')).toContainText(NO_RECIPIENT_WARNING)
    const messageContent = requestWindow.getByTestId(selectors.signMessageContent)
    await sharedPages.signMessage.expectClearSigningAddress(
      messageContent,
      SA_ADDRESS,
      `The Permit2 title should name the spender ${SA_ADDRESS}`
    )
    await sharedPages.signMessage.expectClearSigningTokenAmount(
      messageContent,
      '1',
      'USDC',
      'The Permit2 title should show exactly 1 USDC'
    )

    await rejectRequest(requestWindow, selectors.signMessageRejectButton)
    expect(await sharedPages.stubDapp.getRequestOutcome(requestId)).toMatchObject(
      USER_REJECTED_OUTCOME
    )
  })

  test('refuses typed data for another network without opening a window', async () => {
    const requestId = 'typed-data-other-chain'
    const typedData = getPermitWitnessTransferFrom(
      mainConstants.chainIds.ethereum,
      tokens.usdc.ethereum.address
    )
    const outcome = await sharedPages.stubDapp.sendRequestWithoutPrompt(
      requestId,
      'eth_signTypedData_v4',
      [BA_ADDRESS, JSON.stringify(typedData)]
    )

    expect(outcome).toMatchObject({
      status: 'rejected',
      code: mainConstants.dappErrorCodes.invalidRequest
    })
    expect(outcome.status === 'rejected' && outcome.message).toContain(CHAIN_MISMATCH_ERROR)

    const requestWindowUrls = sharedPages.basePage.context
      .pages()
      .map((page) => page.url())
      .filter((url) => url.includes(mainConstants.urls.requestWindow))
    expect(requestWindowUrls, 'No request window should open').toEqual([])
  })

  test('shows the spender and amount of a token approval', async () => {
    const requestId = 'usdc-approval'
    const requestWindow = await sharedPages.stubDapp.sendRequest(requestId, 'eth_sendTransaction', [
      {
        from: BA_ADDRESS,
        to: tokens.usdc.base.address,
        data: ERC20_INTERFACE.encodeFunctionData('approve', [SA_ADDRESS, ONE_USDC])
      }
    ])

    const callCard = requestWindow.getByTestId(selectors.transactionCallDyn(0))
    await expect(callCard).toContainText('Approve')
    await sharedPages.signMessage.expectClearSigningAddressRow(callCard, 'Spender', SA_ADDRESS)
    await sharedPages.signMessage.expectClearSigningTokenRow(callCard, 'Amount', '1', 'USDC')
    // The fee shows only after the estimate is done
    await expect
      .poll(() => sharedPages.basePage.getSelectedFeeUsd(requestWindow), {
        message: 'The sign screen should show a fee'
      })
      .toBeGreaterThan(0)

    await rejectRequest(requestWindow, selectors.transactionButtonReject)
    expect(await sharedPages.stubDapp.getRequestOutcome(requestId)).toMatchObject(
      USER_REJECTED_OUTCOME
    )
  })
})
