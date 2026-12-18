import { BA_ADDRESS, baParams, SA_ADDRESS } from 'constants/env'
import mainConstants from 'constants/mainConstants'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { AbiCoder, Interface, MaxUint256, solidityPacked, ZeroAddress } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

import { PageManager } from '../../pages/utils/page_instances'

const PERMIT_2_ADDRESS = '0x000000000022D473030F116dDEE9F6B43aC78BA3'
const ONE_USDC = '1000000'
const PERMIT_DEADLINE = '4102444800' // 2100-01-01
const UNISWAP_ROUTER_ADDRESS = '0x6fF5693b99212Da76ad316178A184AB56D299b43' // Universal Router on Base
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006'
const MAX_UINT160 = 2n ** 160n - 1n
const SWAP_AMOUNT = '10000' // 0.01 USDC
const USDC_WETH_POOL_FEE = 500
const V3_SWAP_EXACT_IN_COMMAND = '0x00'

const NO_RECIPIENT_WARNING =
  'This request does not say who receives the tokens. Whoever submits it decides where the tokens go.'
const UNLIMITED_APPROVAL_WARNING =
  'This app can spend this token from your account with no limit. Continue only if you trust it.'
const CHAIN_MISMATCH_ERROR = 'does not match'

const USER_REJECTED_OUTCOME = {
  status: 'rejected',
  code: mainConstants.dappErrorCodes.userRejected
}

const ERC20_INTERFACE = new Interface(['function approve(address spender, uint256 amount)'])
const PERMIT_2_INTERFACE = new Interface([
  'function approve(address token, address spender, uint160 amount, uint48 expiration)'
])
const UNISWAP_ROUTER_INTERFACE = new Interface([
  'function execute(bytes commands, bytes[] inputs, uint256 deadline) payable'
])

/** The three calls of a Uniswap swap through Permit2, where `recipient` gets the bought WETH. */
const getUniswapSwapCalls = (recipient: string) => {
  const usdcAddress = tokens.usdc.base.address
  const swapInput = AbiCoder.defaultAbiCoder().encode(
    ['address', 'uint256', 'uint256', 'bytes', 'bool'],
    [
      recipient,
      SWAP_AMOUNT,
      0,
      solidityPacked(
        ['address', 'uint24', 'address'],
        [usdcAddress, USDC_WETH_POOL_FEE, WETH_ADDRESS]
      ),
      true
    ]
  )

  return [
    {
      to: usdcAddress,
      data: ERC20_INTERFACE.encodeFunctionData('approve', [PERMIT_2_ADDRESS, MaxUint256])
    },
    {
      to: PERMIT_2_ADDRESS,
      data: PERMIT_2_INTERFACE.encodeFunctionData('approve', [
        usdcAddress,
        UNISWAP_ROUTER_ADDRESS,
        MAX_UINT160,
        PERMIT_DEADLINE
      ])
    },
    {
      to: UNISWAP_ROUTER_ADDRESS,
      data: UNISWAP_ROUTER_INTERFACE.encodeFunctionData('execute', [
        V3_SWAP_EXACT_IN_COMMAND,
        [swapInput],
        PERMIT_DEADLINE
      ])
    }
  ]
}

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

    await sharedPages.dappRequest.rejectRequest(requestWindow)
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
        data: ERC20_INTERFACE.encodeFunctionData('approve', [SA_ADDRESS, MaxUint256])
      }
    ])

    const callCard = requestWindow.getByTestId(selectors.transactionCallDyn(0))
    await expect(callCard).toContainText('Approve')
    await sharedPages.signMessage.expectClearSigningAddressRow(callCard, 'Spender', SA_ADDRESS)
    await sharedPages.signMessage.expectClearSigningTokenRow(
      callCard,
      'Amount',
      'unlimited',
      'USDC'
    )
    const unlimitedWarning = requestWindow.getByText(UNLIMITED_APPROVAL_WARNING)
    await expect(unlimitedWarning).toBeVisible()

    await sharedPages.dappRequest.editApprovalAmount(requestWindow, callCard, '1')
    await sharedPages.signMessage.expectClearSigningAddressRow(callCard, 'Spender', SA_ADDRESS)
    await sharedPages.signMessage.expectClearSigningTokenRow(callCard, 'Amount', '1', 'USDC')
    await expect(
      unlimitedWarning,
      'An approval lowered to 1 USDC should not warn about an unlimited amount'
    ).toBeHidden()
    // The fee shows only after the estimate is done
    await expect
      .poll(() => sharedPages.basePage.getSelectedFeeUsd(requestWindow), {
        message: 'The sign screen should show a fee'
      })
      .toBeGreaterThan(0)

    await sharedPages.dappRequest.rejectRequest(requestWindow, selectors.transactionButtonReject)
    expect(await sharedPages.stubDapp.getRequestOutcome(requestId)).toMatchObject(
      USER_REJECTED_OUTCOME
    )
  })

  test('a Uniswap batch shows who gets the tokens and what leaves the account', async () => {
    const requestId = 'uniswap-batch'
    const requestWindow = await sharedPages.stubDapp.sendRequest(requestId, 'wallet_sendCalls', [
      {
        version: '2.0.0',
        from: BA_ADDRESS,
        chainId: `0x${mainConstants.chainIds.base.toString(16)}`,
        atomicRequired: false,
        calls: getUniswapSwapCalls(SA_ADDRESS)
      }
    ])

    await expect(
      requestWindow.locator(selectors.transactionCalls),
      'The screen should show one card per call'
    ).toHaveCount(3)

    const tokenApprovalCard = requestWindow.getByTestId(selectors.transactionCallDyn(0))
    await sharedPages.signMessage.expectClearSigningAddressRow(
      tokenApprovalCard,
      'Spender',
      PERMIT_2_ADDRESS
    )
    await sharedPages.signMessage.expectClearSigningTokenRow(
      tokenApprovalCard,
      'Amount',
      'unlimited',
      'USDC'
    )

    const permit2ApprovalCard = requestWindow.getByTestId(selectors.transactionCallDyn(1))
    await sharedPages.signMessage.expectClearSigningAddressRow(
      permit2ApprovalCard,
      'Spender',
      UNISWAP_ROUTER_ADDRESS
    )
    // The Permit2 descriptor names the max amount itself, so it is not the app's own "unlimited"
    await sharedPages.signMessage.expectClearSigningTokenRow(
      permit2ApprovalCard,
      'Amount',
      'Unlimited',
      'USDC'
    )

    const swapCard = requestWindow.getByTestId(selectors.transactionCallDyn(2))
    // The card of a Uniswap swap names the tokens only, the amount is in the simulation below
    await expect(swapCard, 'The swap should sell USDC and buy WETH').toContainText(
      /Swap\s*USDC\s*for\s*WETH/
    )
    await sharedPages.signMessage.expectClearSigningAddress(
      swapCard,
      SA_ADDRESS,
      `The swap should show that ${SA_ADDRESS} gets the tokens`
    )

    await sharedPages.signMessage.expectClearSigningTokenAmount(
      requestWindow.getByTestId(selectors.simulationAssetsOut),
      '-0.01',
      'USDC',
      '"Assets out" should show exactly -0.01 USDC'
    )
    await expect(
      requestWindow.getByTestId(selectors.simulationAssetsIn),
      'The account gets nothing from a swap that pays another address'
    ).toBeHidden()

    await sharedPages.dappRequest.rejectRequest(requestWindow, selectors.transactionButtonReject)
    expect(await sharedPages.stubDapp.getRequestOutcome(requestId)).toMatchObject(
      USER_REJECTED_OUTCOME
    )
  })
})
