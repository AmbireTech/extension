import { BA_ADDRESS, baParams, SA_ADDRESS } from 'constants/env'
import selectors from 'constants/selectors'
import { getAddress, verifyMessage, verifyTypedData } from 'ethers'
import {
  buildAddNetworkRequest,
  buildConnectedDapp,
  buildPermitRequest,
  buildSendTransactionRequest,
  buildSiweRequest,
  buildWatchAssetRequest,
  DAPP_REQUEST_CHAIN_ID,
  PERMIT_DOMAIN,
  PERMIT_MESSAGE,
  PERMIT_TYPES,
  routeTestNetworkRpc,
  SCAM_RECIPIENT_ADDR
} from 'fixtures/dappRequests'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

import { expectRequestResolved, expectUserRejected } from '../../pages/stubDappPage'
import {
  expectClickDoesNotApprove,
  expectTextVisible,
  REQUEST_SCREEN_TIMEOUT
} from '../../utils/requestWindow'
import { HTTP_STATUS_SERVER_ERROR } from '../../utils/routeMock'

const CHAIN_ID = DAPP_REQUEST_CHAIN_ID
const CONNECT_REQUEST_ID = 'connect'
const STUB_DAPP_PATH = '/e2e-stub-dapp'

// A route serves the stub app on these sites, so the tests do not depend on the real ones
const SCAM_SITE_HOST = 'e2e-scam-site.com'
const LOOKALIKE_SITE_URL = `https://uniswap-rewards.com${STUB_DAPP_PATH}`
const SHARED_HOSTING_SITE_URL = `https://e2e-app.vercel.app${STUB_DAPP_PATH}`
const scamSiteUrl = `https://${SCAM_SITE_HOST}${STUB_DAPP_PATH}`

const HARMFUL_APP_BANNER = 'Potentially harmful app'
const HARMFUL_TRANSACTION_BANNER = 'Potentially harmful transaction'
const SUSPICIOUS_HOSTING_BANNER = 'Suspicious app hosting'
const HOLD_TO_SIGN_TEXT = 'Hold to sign'
const HOLD_TO_CONTINUE_TEXT = 'Hold to continue anyway'

test.describe('dappSafety', { tag: '@dappSafety' }, () => {
  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('a user on a scam-listed site has to hold down every approval', async ({ pages }) => {
    await pages.initWithStorage(baParams, { scamList: { domains: [SCAM_SITE_HOST] } })
    const { stubDapp, signMessage, dappRequest } = pages
    await routeTestNetworkRpc(stubDapp.context)
    await stubDapp.open(scamSiteUrl)

    await test.step('connecting needs a hold, and a click does not connect', async () => {
      const connectWindow = await stubDapp.requestConnection()
      const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

      await expectTextVisible(connectWindow, 'Danger')
      await expectTextVisible(connectWindow, 'Potential danger!')
      await expect(connectButton).toHaveText(HOLD_TO_CONTINUE_TEXT)
      await expectClickDoesNotApprove(connectButton, () =>
        stubDapp.isRequestPending(CONNECT_REQUEST_ID)
      )

      await stubDapp.completeConnection(connectWindow, CHAIN_ID, { holdToConnect: true })
    })

    await test.step('a permit-like signature needs a hold', async () => {
      const requestId = 'typed-data'
      const signWindow = await stubDapp.sendRequest(
        requestId,
        'eth_signTypedData_v4',
        buildPermitRequest()
      )
      const signButton = signMessage.signButton(signWindow)

      await expectTextVisible(signWindow, HARMFUL_APP_BANNER)
      await expect(signButton).toHaveText(HOLD_TO_SIGN_TEXT)
      await expectClickDoesNotApprove(signButton, () => stubDapp.isRequestPending(requestId))

      await signMessage.holdToSign(signWindow)

      const signature = expectRequestResolved(
        'signing the permit',
        await stubDapp.getRequestOutcome(requestId)
      ) as string
      expect(verifyTypedData(PERMIT_DOMAIN, PERMIT_TYPES, PERMIT_MESSAGE, signature)).toBe(
        getAddress(BA_ADDRESS)
      )
    })

    await test.step('a sign-in needs a hold, and auto-login is off, so the next one asks again', async () => {
      const firstRequestId = 'sign-in-1'
      const firstSignIn = buildSiweRequest(SCAM_SITE_HOST, 'e2eSignIn1')
      const signWindow = await stubDapp.sendRequest(
        firstRequestId,
        'personal_sign',
        firstSignIn.params
      )
      const signButton = signMessage.signButton(signWindow)

      await expectTextVisible(signWindow, HARMFUL_APP_BANNER)
      await expect(signButton).toHaveText('Hold to sign in')
      await expect(
        signWindow.getByTestId(selectors.siweAutoLoginToggle).locator('input')
      ).toBeDisabled()
      await expectClickDoesNotApprove(signButton, () => stubDapp.isRequestPending(firstRequestId))

      await signMessage.holdToSign(signWindow)

      const signature = expectRequestResolved(
        'signing in',
        await stubDapp.getRequestOutcome(firstRequestId)
      ) as string
      expect(verifyMessage(firstSignIn.message, signature)).toBe(getAddress(BA_ADDRESS))

      // sendRequest fails when no window opens, which is what a silent sign-in would cause
      const secondRequestId = 'sign-in-2'
      const secondSignWindow = await stubDapp.sendRequest(
        secondRequestId,
        'personal_sign',
        buildSiweRequest(SCAM_SITE_HOST, 'e2eSignIn2').params
      )
      await expect(signMessage.signButton(secondSignWindow)).toHaveText('Hold to sign in')
      await signMessage.holdToSign(secondSignWindow)
      expectRequestResolved('signing in again', await stubDapp.getRequestOutcome(secondRequestId))
    })

    await test.step('a transaction needs a hold', async () => {
      const requestId = 'transaction'
      const requestWindow = await stubDapp.sendRequest(
        requestId,
        'eth_sendTransaction',
        buildSendTransactionRequest(SA_ADDRESS)
      )

      await expectTextVisible(requestWindow, HARMFUL_APP_BANNER)
      await expect(dappRequest.transactionHoldButton(requestWindow)).toHaveText(HOLD_TO_SIGN_TEXT, {
        timeout: REQUEST_SCREEN_TIMEOUT
      })
      await expect(dappRequest.transactionClickButton(requestWindow)).toHaveCount(0)

      await dappRequest.rejectRequest(requestWindow, selectors.transactionButtonReject)
      expectUserRejected('rejecting the transaction', await stubDapp.getRequestOutcome(requestId))
    })

    await test.step('adding a network needs a hold', async () => {
      const requestId = 'add-network'
      const requestWindow = await stubDapp.sendRequest(
        requestId,
        'wallet_addEthereumChain',
        buildAddNetworkRequest()
      )

      await expectTextVisible(requestWindow, HARMFUL_APP_BANNER)
      // The wallet checks the network first, and asks for the hold only for the step after that
      const addNetworkButton = dappRequest.resolveButton(requestWindow)
      await expect(addNetworkButton).toHaveText('Check RPC')
      await addNetworkButton.click()
      await expect(addNetworkButton).toHaveText('Hold to add network')

      await dappRequest.rejectRequest(requestWindow)
      expectUserRejected('rejecting the network', await stubDapp.getRequestOutcome(requestId))
    })

    await test.step('adding a token needs a hold', async () => {
      const requestId = 'add-token'
      const requestWindow = await stubDapp.sendRequest(
        requestId,
        'wallet_watchAsset',
        buildWatchAssetRequest()
      )

      await expectTextVisible(requestWindow, HARMFUL_APP_BANNER)
      await expect(dappRequest.resolveButton(requestWindow)).toHaveText('Hold to add token')

      await dappRequest.rejectRequest(requestWindow)
      expectUserRejected('rejecting the token', await stubDapp.getRequestOutcome(requestId))
    })
  })

  test('a lookalike of a known app needs a hold to connect', async ({ pages }) => {
    await pages.initWithStorage(baParams)
    await pages.stubDapp.open(LOOKALIKE_SITE_URL)

    const connectWindow = await pages.stubDapp.requestConnection()
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    await expectTextVisible(connectWindow, 'Warning!')
    await expect(
      connectWindow.getByText(/looks like the official Uniswap website \(uniswap\.org\)/)
    ).toBeVisible()
    await expect(connectButton).toHaveText(HOLD_TO_CONTINUE_TEXT)
    // The passed badge on a lookalike would tell the user that the site is safe
    await expect(connectWindow.getByTestId(selectors.dappSecurityCheckPassed)).toHaveCount(0)

    await pages.stubDapp.completeConnection(connectWindow, CHAIN_ID, { holdToConnect: true })
  })

  test('a site is not connected while the check loads, and a failed check asks for a hold', async ({
    pages
  }) => {
    let failListDownload: () => void
    const listDownloadHeld = new Promise<void>((resolve) => {
      failListDownload = resolve
    })

    await pages.initWithStorage(baParams, {
      scamList: async (route) => {
        await listDownloadHeld
        await route.fulfill({ status: HTTP_STATUS_SERVER_ERROR })
      }
    })
    await pages.stubDapp.open()

    const connectWindow = await pages.stubDapp.requestConnection()
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    await test.step('the button is disabled while the list downloads', async () => {
      await expect(connectButton).toHaveText('Loading...')
      await expect(connectButton).toHaveAttribute('aria-disabled', 'true')
    })

    await test.step('after the download fails the user is told the site was not checked', async () => {
      failListDownload()

      await expectTextVisible(
        connectWindow,
        "We couldn't check this domain for malicious activity. Proceed with caution."
      )
      await expect(connectButton).toHaveText('Hold to connect')
    })

    await pages.stubDapp.completeConnection(connectWindow, CHAIN_ID, { holdToConnect: true })
  })

  test('a transaction to a scam-listed address needs a hold, even from a normal site', async ({
    pages
  }) => {
    await pages.initWithStorage(baParams, {
      scamList: { addresses: [SCAM_RECIPIENT_ADDR] }
    })
    const { stubDapp, dappRequest } = pages
    await stubDapp.open()
    // Connect turns on only after the scam list loads, so the address check has the list
    await stubDapp.connect(CHAIN_ID)

    const requestId = 'transaction'
    const requestWindow = await stubDapp.sendRequest(
      requestId,
      'eth_sendTransaction',
      buildSendTransactionRequest(SCAM_RECIPIENT_ADDR)
    )

    await expectTextVisible(requestWindow, HARMFUL_TRANSACTION_BANNER)
    await expect(dappRequest.transactionHoldButton(requestWindow)).toHaveText(HOLD_TO_SIGN_TEXT)
    await expect(dappRequest.transactionClickButton(requestWindow)).toHaveCount(0)

    await dappRequest.rejectRequest(requestWindow, selectors.transactionButtonReject)
    expectUserRejected('rejecting the transaction', await stubDapp.getRequestOutcome(requestId))
  })

  test('a site that got on the scam list after the user connected it needs a hold to sign', async ({
    pages
  }) => {
    await pages.initWithStorage(
      { ...baParams, dappsV2: [buildConnectedDapp(SCAM_SITE_HOST)] },
      { scamList: { domains: [SCAM_SITE_HOST] } }
    )
    const { stubDapp, signMessage, dappRequest } = pages
    await stubDapp.open(scamSiteUrl)

    const requestId = 'typed-data'
    const signWindow = await stubDapp.sendRequest(
      requestId,
      'eth_signTypedData_v4',
      buildPermitRequest()
    )

    await expectTextVisible(signWindow, HARMFUL_APP_BANNER)
    await expect(signMessage.signButton(signWindow)).toHaveText(HOLD_TO_SIGN_TEXT)

    await dappRequest.rejectRequest(signWindow)
    expectUserRejected('rejecting the permit', await stubDapp.getRequestOutcome(requestId))
  })

  test('a site on shared hosting is flagged until the user trusts it', async ({ pages }) => {
    await pages.initWithStorage(baParams)
    const { stubDapp, signMessage, dappRequest } = pages
    await stubDapp.open(SHARED_HOSTING_SITE_URL)

    const connectWindow = await stubDapp.requestConnection()
    const connectButton = connectWindow.getByTestId(selectors.dappConnectButton)

    await test.step('the connect screen warns and offers to trust the app', async () => {
      await expectTextVisible(connectWindow, 'Warning!')
      await expect(connectButton).toHaveText(HOLD_TO_CONTINUE_TEXT)
      await connectWindow.getByTestId(selectors.dappConnectTrustButton).click()
    })

    await test.step('after trusting, the screen says so and a click connects', async () => {
      await expectTextVisible(connectWindow, 'Trusted by you')
      await expect(connectButton).toHaveText('Connect')

      await stubDapp.completeConnection(connectWindow, CHAIN_ID)
    })

    await test.step('after trusting, a signature request has no hosting warning', async () => {
      const requestId = 'typed-data'
      const signWindow = await stubDapp.sendRequest(
        requestId,
        'eth_signTypedData_v4',
        buildPermitRequest()
      )

      // A hold button would mean the app is still flagged
      await expect(signMessage.signButton(signWindow)).toHaveText('Sign', {
        timeout: REQUEST_SCREEN_TIMEOUT
      })
      await expect(signWindow.getByText(SUSPICIOUS_HOSTING_BANNER, { exact: true })).toHaveCount(0)
      await expect(signWindow.getByText(HARMFUL_APP_BANNER, { exact: true })).toHaveCount(0)

      await dappRequest.rejectRequest(signWindow)
      expectUserRejected('rejecting the permit', await stubDapp.getRequestOutcome(requestId))
    })
  })
})
