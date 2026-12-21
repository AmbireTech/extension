import { SA_ADDRESS, saParams } from 'constants/env'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { parseEther, toQuantity } from 'ethers'
import { test } from 'fixtures/pageObjects'

import { expect, Page } from '@playwright/test'

import { ESTIMATE_UPDATE_INTERVAL } from '../../../src/ambire-common/src/consts/intervals'
import { AMBIRE_RPC_URL } from '../../pages/basePage'
import { expectRequestResolved, expectUserRejected } from '../../pages/stubDappPage'
import { PageManager } from '../../pages/utils/page_instances'
import { failJsonRpcCalls, getMockedBroadcastCount, RPC_METHODS } from '../../utils/broadcastMock'
import { REQUEST_SCREEN_TIMEOUT } from '../../utils/requestWindow'

const SMART_ACCOUNT_ADDR: string = SA_ADDRESS
const BASIC_ACCOUNT_ADDR: string | undefined = saParams.parsedKeystoreAccounts.find(
  ({ addr }: { addr: string }) => addr !== SMART_ACCOUNT_ADDR
)?.addr

// Both accounts hold ETH here, so each of them can pay a fee with it
const FEE_TOKEN = tokens.eth.optimism
const SEND_TOKEN = tokens.usdc.optimism
const CHAIN_ID = Number(FEE_TOKEN.chainId)
const NETWORK_RPC_URL = `${new URL(AMBIRE_RPC_URL).host}/${FEE_TOKEN.chainName}`

// After an error the app estimates again only on its next interval, and the estimate takes time too
const NEXT_ESTIMATE_TIMEOUT_MS = ESTIMATE_UPDATE_INTERVAL + REQUEST_SCREEN_TIMEOUT

const WAKE_REQUEST_ID = 'wake-background'
const SMALL_VALUE = '0x1'
// More than any test account will ever hold
const TOO_MUCH_ETH = toQuantity(parseEther('1000000'))

const ESTIMATION_FAILED_TEXT = 'Transaction cannot be sent because of an unknown error.'
const BUNDLER_WARNING_TEXT = 'Fee options are temporarily limited'
const INSUFFICIENT_ETH_TEXT = 'Insufficient ETH'

const BUNDLER_REFUSAL = 'e2e bundler refusal'
const NODE_REFUSAL = 'insufficient funds for gas * price + value'
const NODE_REFUSAL_TEXT = 'insufficient funds for the transaction fee'

let sharedPages: PageManager

/** The app asks to send ETH from the Smart Account. Returns the sign screen. */
const requestTransaction = (requestId: string, value: string): Promise<Page> =>
  sharedPages.stubDapp.sendRequest(requestId, 'eth_sendTransaction', [
    { from: SMART_ACCOUNT_ADDR, to: BASIC_ACCOUNT_ADDR, value }
  ])

const expectSignDisabled = (signScreen: Page) =>
  expect(sharedPages.dappRequest.transactionClickButton(signScreen)).toHaveAttribute(
    'aria-disabled',
    'true'
  )

const expectSignEnabled = (signScreen: Page) =>
  expect(sharedPages.dappRequest.transactionClickButton(signScreen)).not.toHaveAttribute(
    'aria-disabled',
    'true'
  )

const rejectTransaction = async (requestId: string, signScreen: Page) => {
  await sharedPages.dappRequest.rejectRequest(signScreen, selectors.transactionButtonReject)
  expectUserRejected(requestId, await sharedPages.stubDapp.getRequestOutcome(requestId))
}

// All tests share one session, and each one leaves no open request and no failing calls behind
test.describe('signScreenErrors', { tag: '@signScreenErrors' }, () => {
  test.describe.configure({ mode: 'default' })

  test.beforeAll(async ({ pages }) => {
    if (!BASIC_ACCOUNT_ADDR) {
      throw new Error(
        `SA_ACCOUNTS has to hold a second account next to ${SMART_ACCOUNT_ADDR} for these tests`
      )
    }

    await pages.initWithStorage(saParams)
    sharedPages = pages
    await pages.stubDapp.open()
    await pages.stubDapp.connect(CHAIN_ID)
  })

  test.beforeEach(async () => {
    const { basePage, stubDapp } = sharedPages
    // The mock starts only once it sees a request of the background, and an idle wallet sends none
    await Promise.all([
      basePage.mockBroadcast('The test makes the network refuse or fail'),
      stubDapp.sendRequestWithoutPrompt(WAKE_REQUEST_ID, 'eth_blockNumber', [])
    ])
    await sharedPages.dashboard.selectAccount(SMART_ACCOUNT_ADDR)
  })

  test.afterAll(async () => {
    await sharedPages?.basePage.context.close()
  })

  test('the fee comes back after the network and then the bundler were down', async () => {
    const { context } = sharedPages.basePage
    const requestId = 'fee-recovery'
    const restoreBundler = failJsonRpcCalls(context, {
      methods: [RPC_METHODS.estimateUserOperationGas]
    })
    const restoreNetwork = failJsonRpcCalls(context, { url: NETWORK_RPC_URL })
    const signScreen = await requestTransaction(requestId, SMALL_VALUE)
    const bundlerWarning = signScreen.getByTestId(selectors.transaction.bundlerWarning)

    await test.step('with the network down, the screen says so and Sign is disabled', async () => {
      await expect(signScreen.getByText(ESTIMATION_FAILED_TEXT)).toBeVisible({
        timeout: REQUEST_SCREEN_TIMEOUT
      })
      await expectSignDisabled(signScreen)
    })

    await test.step('with only the bundler down, ETH of the Basic Account can pay the fee', async () => {
      restoreNetwork()

      await expect(bundlerWarning).toContainText(BUNDLER_WARNING_TEXT, {
        timeout: NEXT_ESTIMATE_TIMEOUT_MS
      })
      await sharedPages.basePage.selectFeeToken(BASIC_ACCOUNT_ADDR!, FEE_TOKEN, false, signScreen)
      await expectSignEnabled(signScreen)
    })

    await test.step('Retry brings back the Gas Tank', async () => {
      restoreBundler()
      await signScreen.getByTestId(selectors.transaction.bundlerWarningRetryButton).click()

      await expect(bundlerWarning).toBeHidden()
      await sharedPages.basePage.selectFeeToken(
        SMART_ACCOUNT_ADDR,
        tokens.usdc.ethereum,
        true,
        signScreen
      )
      await expectSignEnabled(signScreen)
    })

    await rejectTransaction(requestId, signScreen)
  })

  test('sending more ETH than the account holds cannot be signed', async () => {
    const requestId = 'too-much-eth'
    const signScreen = await requestTransaction(requestId, TOO_MUCH_ETH)

    await expect(signScreen.getByText(INSUFFICIENT_ETH_TEXT, { exact: true })).toBeVisible({
      timeout: REQUEST_SCREEN_TIMEOUT
    })
    await expectSignDisabled(signScreen)

    await rejectTransaction(requestId, signScreen)
  })

  test('a Smart Account transaction that the bundler refused can be signed again and is sent once', async () => {
    const { basePage, dappRequest, stubDapp } = sharedPages
    const requestId = 'refused-by-bundler'
    const signScreen = await requestTransaction(requestId, SMALL_VALUE)
    const signButton = dappRequest.transactionClickButton(signScreen)

    await test.step('the reason shows and the app keeps waiting', async () => {
      await basePage.expectRefusedBroadcast({
        signPage: signScreen,
        signButton,
        failure: { methods: [RPC_METHODS.sendUserOperation], refusal: BUNDLER_REFUSAL },
        errorText: BUNDLER_REFUSAL
      })
      expect(await stubDapp.isRequestPending(requestId), 'the request after the refusal').toBe(true)
    })

    await test.step('the second Sign sends one transaction', async () => {
      await basePage.signTransaction({
        signPage: signScreen,
        signButton,
        successLocator: signScreen.getByTestId(selectors.transaction.explorer.txnSignedStep)
      })

      expectRequestResolved('the transaction', await stubDapp.getRequestOutcome(requestId))
      expect(getMockedBroadcastCount(basePage.context), 'sent transactions').toBe(1)
    })
  })

  test('a Basic Account send that the network refused shows the reason, and is sent once after a second Sign', async () => {
    const { basePage, dashboard, transfer } = sharedPages
    const signButton = transfer.page.getByTestId(selectors.signButton)

    await test.step('fill the form and pay the fee in ETH', async () => {
      await dashboard.selectAccount(BASIC_ACCOUNT_ADDR!)
      await transfer.navigateToTransfer()
      await transfer.fillForm(SEND_TOKEN, SMART_ACCOUNT_ADDR)
      await transfer.expectButtonEnabled(selectors.transaction.proceedBtn)
      await transfer.click(selectors.transaction.proceedBtn)
      await transfer.selectFeeToken(BASIC_ACCOUNT_ADDR!, FEE_TOKEN, false)
    })

    await test.step('the reason shows', async () => {
      await transfer.expectRefusedBroadcast({
        signPage: transfer.page,
        signButton,
        failure: { methods: [RPC_METHODS.sendRawTransaction], refusal: NODE_REFUSAL },
        errorText: NODE_REFUSAL_TEXT
      })
    })

    await test.step('the second Sign sends one transaction', async () => {
      await transfer.signTransaction({
        signPage: transfer.page,
        signButton,
        successLocator: transfer.page
          .getByTestId(selectors.transaction.confirmingYourTransactionText)
          .or(transfer.page.getByTestId(selectors.txnStatus))
      })
      await transfer.compareText(selectors.txnStatus, 'Transfer done!')

      expect(getMockedBroadcastCount(basePage.context), 'sent transactions').toBe(1)
    })
  })
})
