import { BA_ADDRESS, baParams } from 'constants/env'
import selectors from 'constants/selectors'
import { getAddress, verifyMessage, verifyTypedData } from 'ethers'
import {
  buildNoteRequest,
  buildPlainMessageRequest,
  buildSendTransactionRequest,
  buildSiweRequest,
  DAPP_REQUEST_CHAIN_ID,
  NOTE_DOMAIN,
  NOTE_TYPES,
  SCAM_RECIPIENT_ADDR
} from 'fixtures/dappRequests'
import { test } from 'fixtures/pageObjects'

import { errors, expect, Locator, Page } from '@playwright/test'

import {
  CONNECT_REQUEST_ID,
  DappRequestOutcome,
  expectRequestResolved,
  expectUserRejected,
  STUB_DAPP_NAME,
  StubDappPage
} from '../../pages/stubDappPage'
import { PageManager } from '../../pages/utils/page_instances'
import {
  clickButtonThatClosesWindow,
  getOpenRequestWindows,
  REQUEST_SCREEN_TIMEOUT
} from '../../utils/requestWindow'

const STUB_DAPP_PATH = '/e2e-stub-dapp'
const SECOND_APP_URL = `https://e2e-second-app.com${STUB_DAPP_PATH}`
const SIGN_IN_APP_HOST = 'e2e-sign-in-app.com'

const TYPED_DATA_METHOD = 'eth_signTypedData_v4'
const TRANSACTION_REQUEST_TITLE = 'Sign transaction'
const MESSAGE_CHANGED_ERROR = 'The message changed after you reviewed it.'

// How long after the second app sends its message the user approves. The wallet takes a few dozen
// milliseconds to show the new message, and more on a slow machine
const APPROVAL_DELAYS_MS = [30, 20, 40, 10, 50, 60, 80, 100, 150]
// Enough for both pages to set their timers before the first one fires
const SCHEDULING_LEAD_MS = 300
const ERROR_TOAST_TIMEOUT = 1000

let sharedPages: PageManager
let secondApp: StubDappPage

const expectSignedBy = (requestName: string, signerAddr: string) =>
  expect(signerAddr, `${requestName}: the signature is for another message`).toBe(
    getAddress(BA_ADDRESS)
  )

const expectPlainMessageSigned = (text: string, outcome: DappRequestOutcome) => {
  const signature = expectRequestResolved(text, outcome) as string
  expectSignedBy(text, verifyMessage(text, signature))
}

const expectNoteSigned = (contents: string, outcome: DappRequestOutcome) => {
  const signature = expectRequestResolved(contents, outcome) as string
  expectSignedBy(contents, verifyTypedData(NOTE_DOMAIN, NOTE_TYPES, { contents }, signature))
}

// Texts in these tests have no spaces, as the wallet shows each word in its own element
const getMessageOnScreen = (requestWindow: Page, text: string) =>
  requestWindow.getByTestId(selectors.signMessageContent).getByText(text).first()

/** Whether the element is on screen. A window that closes during the check shows nothing. */
const isShown = (element: Locator) =>
  element.isVisible().catch((error) => {
    if (element.page().isClosed()) return false
    throw error
  })

/** Waits until the window shows this message and it can be signed. */
const waitForMessage = async (requestWindow: Page, text: string) => {
  await expect(
    getMessageOnScreen(requestWindow, text),
    `the wallet shows the message "${text}"`
  ).toBeVisible({ timeout: REQUEST_SCREEN_TIMEOUT })
  // RN-Web drops aria-disabled once the button is enabled, see SignMessagePage.signMessage
  await expect(sharedPages.signMessage.signButton(requestWindow)).not.toHaveAttribute(
    'aria-disabled',
    'true'
  )
}

/**
 * Fails when a request was answered while another one was on screen. Waits until the window shows
 * its message first, or closes, which is what happens when nothing is left to answer.
 */
const expectStillWaiting = async (
  app: StubDappPage,
  requestId: string,
  requestWindow: Page,
  text: string,
  failureMessage: string
) => {
  await expect
    .poll(
      async () =>
        (await isShown(getMessageOnScreen(requestWindow, text))) || requestWindow.isClosed(),
      { message: `the wallet shows the message "${text}"`, timeout: REQUEST_SCREEN_TIMEOUT }
    )
    .toBe(true)
  expect(requestWindow.isClosed() || !(await app.isRequestPending(requestId)), failureMessage).toBe(
    false
  )
}

const signMessageOnScreen = (requestWindow: Page) =>
  clickButtonThatClosesWindow(sharedPages.signMessage.signButton(requestWindow))

/** Presses Sign at this exact time, and returns the message that was on screen at that moment. */
const approveAt = (requestWindow: Page, approvalTime: number) =>
  requestWindow.evaluate(
    ({ time, buttonTestID, contentTestID }) =>
      new Promise<string>((resolve) => {
        setTimeout(() => {
          const find = (testID: string) =>
            document.querySelector<HTMLElement>(`[data-testid="${testID}"]`)
          const textOnScreen = find(contentTestID)?.innerText ?? ''

          find(buttonTestID)?.click()
          resolve(textOnScreen)
        }, time - Date.now())
      }),
    {
      time: approvalTime,
      buttonTestID: selectors.signMessageButton,
      contentTestID: selectors.signMessageContent
    }
  )

const isErrorShown = (requestWindow: Page, text: string) =>
  requestWindow
    .getByText(text)
    .first()
    .waitFor({ timeout: ERROR_TOAST_TIMEOUT })
    .then(
      () => true,
      (error) => {
        if (error instanceof errors.TimeoutError || requestWindow.isClosed()) return false
        throw error
      }
    )

const expectPendingRequestsBehind = (requestWindow: Page, count: number) =>
  expect(
    requestWindow.getByText(`${count} more pending request${count > 1 ? 's' : ''}`, { exact: true })
  ).toBeVisible({ timeout: REQUEST_SCREEN_TIMEOUT })

// One session for all tests, as each test answers every request it sends
test.describe('dappRequestQueue', { tag: '@dappRequestQueue' }, () => {
  test.describe.configure({ mode: 'default' })

  test.beforeAll(async ({ pages }) => {
    await pages.initWithStorage(baParams)
    await pages.stubDapp.open()
    await pages.stubDapp.connect(DAPP_REQUEST_CHAIN_ID)
    secondApp = pages.createStubDapp()
    await secondApp.open(SECOND_APP_URL)
    await secondApp.connect(DAPP_REQUEST_CHAIN_ID)
    sharedPages = pages
  })

  test('a sign-in sent right after connecting is shown and signed', async () => {
    const requestId = 'sign-in'
    const signIn = buildSiweRequest(SIGN_IN_APP_HOST, 'e2eSignInAfterConnect')
    const app = sharedPages.createStubDapp()
    await app.open(`https://${SIGN_IN_APP_HOST}${STUB_DAPP_PATH}`)

    const connectWindow = await app.requestConnection()
    await app.startRequests([{ id: requestId, method: 'personal_sign', params: signIn.params }], {
      afterRequestId: CONNECT_REQUEST_ID
    })
    await clickButtonThatClosesWindow(await app.getReadyConnectButton(connectWindow))
    expectRequestResolved('connecting the app', await app.getRequestOutcome(CONNECT_REQUEST_ID))

    // The sign-in can show in the window of the connection or in a new one
    let signWindow: Page | undefined
    await expect
      .poll(
        async () => {
          for (const requestWindow of getOpenRequestWindows(app.context)) {
            const signButton = sharedPages.signMessage.signButton(requestWindow)
            if (await isShown(signButton)) signWindow = requestWindow
          }

          return Boolean(signWindow)
        },
        { message: 'the wallet shows the sign-in', timeout: REQUEST_SCREEN_TIMEOUT }
      )
      .toBe(true)
    await signMessageOnScreen(signWindow!)

    const signature = expectRequestResolved(
      'signing in',
      await app.getRequestOutcome(requestId)
    ) as string
    expectSignedBy('signing in', verifyMessage(signIn.message, signature))
  })

  test('rejecting only the transaction keeps the two messages sent with it', async () => {
    const { stubDapp, dappRequest } = sharedPages
    const plainText = 'e2e-plain-message'
    const noteText = 'e2e-typed-data'

    const requestWindow = await stubDapp.sendRequestsAtOnce([
      { id: 'queue-plain', method: 'personal_sign', params: buildPlainMessageRequest(plainText) },
      { id: 'queue-note', method: TYPED_DATA_METHOD, params: buildNoteRequest(noteText) },
      {
        id: 'queue-transaction',
        method: 'eth_sendTransaction',
        params: buildSendTransactionRequest(SCAM_RECIPIENT_ADDR)
      }
    ])
    await expectPendingRequestsBehind(requestWindow, 2)
    expect(getOpenRequestWindows(stubDapp.context), 'the open request windows').toHaveLength(1)

    await dappRequest.openPendingRequest(requestWindow, TRANSACTION_REQUEST_TITLE)
    await dappRequest.rejectWithOption(
      requestWindow,
      selectors.rejectRequestOptionCurrent,
      selectors.transactionButtonReject
    )
    expectUserRejected(
      'rejecting the transaction',
      await stubDapp.getRequestOutcome('queue-transaction')
    )

    const plainMessage = getMessageOnScreen(requestWindow, plainText)
    const note = getMessageOnScreen(requestWindow, noteText)
    await expect
      .poll(
        async () =>
          (await isShown(plainMessage)) || (await isShown(note)) || requestWindow.isClosed(),
        { message: 'the wallet shows one of the messages', timeout: REQUEST_SCREEN_TIMEOUT }
      )
      .toBe(true)
    expect(await stubDapp.isRequestPending('queue-plain'), 'the plain message waits').toBe(true)
    expect(await stubDapp.isRequestPending('queue-note'), 'the typed data waits').toBe(true)

    // The order is up to the wallet
    const isPlainMessageFirst = await plainMessage.isVisible()
    const textsInOrder = isPlainMessageFirst ? [plainText, noteText] : [noteText, plainText]
    for (const text of textsInOrder) {
      await waitForMessage(requestWindow, text)
      await signMessageOnScreen(requestWindow)
      if (text === plainText) {
        expectPlainMessageSigned(text, await stubDapp.getRequestOutcome('queue-plain'))
      } else {
        expectNoteSigned(text, await stubDapp.getRequestOutcome('queue-note'))
      }
    }
  })

  test("rejecting every request of one app keeps the other app's request", async () => {
    const { stubDapp, dappRequest } = sharedPages
    const noteText = 'e2e-second-app-note'

    const requestWindow = await stubDapp.sendRequestsAtOnce([
      {
        id: 'reject-all-plain',
        method: 'personal_sign',
        params: buildPlainMessageRequest('e2e-first-app-message')
      },
      {
        id: 'reject-all-transaction',
        method: 'eth_sendTransaction',
        params: buildSendTransactionRequest(SCAM_RECIPIENT_ADDR)
      }
    ])
    await expectPendingRequestsBehind(requestWindow, 1)
    await secondApp.startRequests([
      { id: 'reject-all-note', method: TYPED_DATA_METHOD, params: buildNoteRequest(noteText) }
    ])
    await expectPendingRequestsBehind(requestWindow, 2)

    await dappRequest.openPendingRequest(requestWindow, TRANSACTION_REQUEST_TITLE)
    await dappRequest.rejectWithOption(
      requestWindow,
      selectors.rejectRequestOptionAll,
      selectors.transactionButtonReject
    )
    for (const requestId of ['reject-all-plain', 'reject-all-transaction']) {
      expectUserRejected(requestId, await stubDapp.getRequestOutcome(requestId))
    }

    await expectStillWaiting(
      secondApp,
      'reject-all-note',
      requestWindow,
      noteText,
      'rejecting every request of the first app also answered the second app'
    )
    await waitForMessage(requestWindow, noteText)
    await expect(requestWindow.getByText(STUB_DAPP_NAME).first()).toBeVisible()
    await signMessageOnScreen(requestWindow)
    expectNoteSigned(noteText, await secondApp.getRequestOutcome('reject-all-note'))
  })

  test('approving a message never signs the one that replaces it on screen', async () => {
    const { stubDapp, dappRequest } = sharedPages
    let isApprovalRefused = false

    for (const delay of APPROVAL_DELAYS_MS) {
      const firstText = `e2e-first-note-${delay}-ms`
      const secondText = `e2e-second-note-${delay}-ms`
      const secondRequestId = `replacing-${delay}`
      const requestWindow = await stubDapp.sendRequest(
        `replaced-${delay}`,
        TYPED_DATA_METHOD,
        buildNoteRequest(firstText)
      )
      await waitForMessage(requestWindow, firstText)

      // Both pages act on their own timer, as calls from the test take longer than the gap it needs
      const sendTime = Date.now() + SCHEDULING_LEAD_MS
      const approval = approveAt(requestWindow, sendTime + delay)
      await secondApp.startRequests(
        [{ id: secondRequestId, method: TYPED_DATA_METHOD, params: buildNoteRequest(secondText) }],
        { sendTime }
      )
      const textAtApproval = await approval

      // Late enough, so the second message was already on screen and the user approved it
      if (textAtApproval.includes(secondText)) {
        expectNoteSigned(secondText, await secondApp.getRequestOutcome(secondRequestId))
        continue
      }

      // Waits for the error first, as a wrong approval takes a moment to be signed
      isApprovalRefused = await isErrorShown(requestWindow, MESSAGE_CHANGED_ERROR)
      await expectStillWaiting(
        secondApp,
        secondRequestId,
        requestWindow,
        secondText,
        `"${secondText}" was answered by an approval pressed ${delay} ms after it was sent, while the screen showed "${textAtApproval}"`
      )
      await waitForMessage(requestWindow, secondText)

      if (isApprovalRefused) {
        await signMessageOnScreen(requestWindow)
        expectNoteSigned(secondText, await secondApp.getRequestOutcome(secondRequestId))
        break
      }

      // Early enough, so the wallet dropped the approval together with the first message
      await dappRequest.rejectRequest(requestWindow)
      expectUserRejected(secondText, await secondApp.getRequestOutcome(secondRequestId))
    }

    expect(
      isApprovalRefused,
      `no approval landed while the wallet was replacing the message, with delays of ${APPROVAL_DELAYS_MS.join(
        ', '
      )} ms`
    ).toBe(true)
  })

  test('closing the window rejects the message and keeps the transaction', async () => {
    const { stubDapp, dashboard, dappRequest } = sharedPages

    const requestWindow = await stubDapp.sendRequestsAtOnce([
      {
        id: 'close-plain',
        method: 'personal_sign',
        params: buildPlainMessageRequest('e2e-closed-window-message')
      },
      {
        id: 'close-transaction',
        method: 'eth_sendTransaction',
        params: buildSendTransactionRequest(SCAM_RECIPIENT_ADDR)
      }
    ])
    await expectPendingRequestsBehind(requestWindow, 1)
    await requestWindow.close()

    expectUserRejected('closing the window', await stubDapp.getRequestOutcome('close-plain'))
    expect(await stubDapp.isRequestPending('close-transaction'), 'the transaction waits').toBe(true)

    // The user finds the transaction on the dashboard and can still answer the app
    const reopenedWindow = await dashboard.handleNewPage(
      dashboard.page.getByTestId(selectors.bannerButtonOpen).first()
    )
    await expect(reopenedWindow.getByTestId(selectors.transactionCallDyn(0))).toBeVisible({
      timeout: REQUEST_SCREEN_TIMEOUT
    })
    await dappRequest.rejectRequest(reopenedWindow, selectors.transactionButtonReject)
    expectUserRejected(
      'rejecting the transaction',
      await stubDapp.getRequestOutcome('close-transaction')
    )
  })
})
