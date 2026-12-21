import { BA_ADDRESS, LEDGER_ADDRESS } from 'constants/env'
import selectors from 'constants/selectors'
import { SpeculosDevice } from 'libs/speculos-device'

import { expect, Locator, Page } from '@playwright/test'

import {
  clickAndWaitForWindowClose,
  clickButtonThatClosesWindow,
  holdAndWaitForWindowClose
} from '../utils/requestWindow'
import { BasePage } from './basePage'

const LEDGER_CONNECTION_DETECTION_MS = 5000

type SignMessageOptions = {
  /** Runs on the request window once Sign is visible and before it is pressed */
  checkBeforeSign?: (signWindow: Page) => Promise<void>
}

export class SignMessagePage extends BasePage {
  /** The sign button of a sign message window, which is a hold button when the app is flagged. */
  signButton(signWindow: Page) {
    return signWindow.getByTestId(selectors.signMessageButton)
  }

  /** Signs with the hold button of a flagged app, and waits for the window to close. */
  async holdToSign(signWindow: Page) {
    await holdAndWaitForWindowClose(this.signButton(signWindow))
  }

  async signMessage(
    message: string,
    type: 'plain' | 'hex' | 'typed',
    ledgerSimulatorControls: SpeculosDevice = undefined,
    expectedSignerAddress?: string,
    { checkBeforeSign }: SignMessageOptions = {}
  ) {
    await this.page.goto('https://sigtool.ambire.com/')

    const dappSelectors = {
      plain: {
        sign: this.page.getByText('Human Message', { exact: true }),
        verify: this.page.getByRole('link', { name: 'Human Message' }),
        messageTextarea: this.page.getByRole('textbox', { name: 'Message (Hello world)' })
      },
      hex: {
        sign: this.page.getByText('Hexadecimal', { exact: true }),
        verify: this.page.getByRole('link', { name: 'Hexadecimal' }),
        messageTextarea: this.page.getByRole('textbox', { name: 'Message (0x......)' })
      },
      typed: {
        sign: this.page.getByText('Typed Data', { exact: true }),
        verify: this.page.getByRole('link', { name: 'Typed Data' }),
        messageTextarea: this.page.getByRole('textbox', { name: '{ domain : {}, types: {},' })
      }
    }

    const signSubTab = dappSelectors[type].sign
    const verifySubTab = dappSelectors[type].verify
    const messageTextarea = dappSelectors[type].messageTextarea

    // Wait for the extension's ethereum provider to be injected before sigtool's wallet
    // detection runs, otherwise the MetaMask option may not appear in the connect modal.
    await this.page.waitForFunction(() => Boolean((window as any).ethereum), { timeout: 10000 })

    const connect = this.page.getByRole('button', { name: 'connect wallet' })
    await connect.click()

    // Dapp Request request window
    const ambire = this.page.getByRole('button', { name: 'MetaMask' })
    const actionWindowPagePromise = this.handleNewPage(ambire)

    // Connect
    const actionWindowPage = await actionWindowPagePromise
    const dappConnect = actionWindowPage.getByTestId(selectors.dappConnectButton)
    // The connect button stays disabled while the dapp security check is loading
    // (blacklisted === 'LOADING'). We can't wait via toBeEnabled() because the button is a
    // RN-Web Pressable <div> without role="button", so Playwright ignores its aria-disabled and
    // treats it as always enabled. RN-Web only renders aria-disabled="true" while disabled and
    // drops the attribute entirely once enabled, so wait for it to no longer be "true".
    await expect(dappConnect).not.toHaveAttribute('aria-disabled', 'true', { timeout: 30000 })
    // The connect request window closes once the connection is authorized. Wait for that
    // instead of proceeding immediately, so signing only starts after the wallet is connected.
    await clickAndWaitForWindowClose(dappConnect)

    await signSubTab.click()

    // Type plain text message
    await messageTextarea.fill(message)

    // Sign
    const sign = this.page.getByRole('button', { name: 'Sign' })
    const signActionWindowPagePromise = this.handleNewPage(sign)

    const signActionWindowPage = await signActionWindowPagePromise

    const signMessageButton = signActionWindowPage.getByTestId(selectors.signMessageButton)
    await expect(signMessageButton).toBeVisible({ timeout: 30000 })

    if (checkBeforeSign) await checkBeforeSign(signActionWindowPage)

    // Fixes flakiness caused by the emulator
    // The app finds out that a Ledger is connected a moment after the window opens, and a press
    // on Sign before that opens the "connect your Ledger" dialog instead of signing. Nothing in
    // the window shows that the app found the device, so the wait is fixed.
    if (ledgerSimulatorControls) {
      await ledgerSimulatorControls.wait(LEDGER_CONNECTION_DETECTION_MS)
    }

    await clickButtonThatClosesWindow(signMessageButton)

    // The signing authentication (password/biometrics re-confirmation) modal is mobile-only -
    // on web the keystore signs directly once signMessageButton is clicked, with no further
    // confirmation step, so there's nothing to wait for or fill in here for non-Ledger signers.

    if (ledgerSimulatorControls) {
      // Wait for the "Review message" screen to appear on the Ledger device before confirming the transaction flow.
      const isReadyToSign = await ledgerSimulatorControls.waitForText('Review message')

      if (isReadyToSign) {
        // Confirm the transaction flow on the Ledger device.
        await ledgerSimulatorControls.confirmTransactionFlow()
      } else {
        throw new Error('Ledger device is not ready to sign the message')
      }
    }

    const signatureResult = this.page.locator('.signatureResult-signature').first()
    // Wait for the signature to actually be produced before reading it; otherwise innerText()
    // can return an empty string and the verification step below fails intermittently.
    await expect(signatureResult).not.toBeEmpty({ timeout: 30000 })
    const signature = await signatureResult.innerText()

    // Verify
    const verifyTab = this.page.getByRole('link', { name: 'Verify' })
    await verifyTab.click()

    const signerAddress = this.page.getByRole('textbox', { name: 'Signer address (0x....)' })
    if (ledgerSimulatorControls) {
      await signerAddress.fill(LEDGER_ADDRESS)
    } else {
      await signerAddress.fill(expectedSignerAddress ?? BA_ADDRESS)
    }

    await verifySubTab.click()

    await messageTextarea.fill(message)

    const signatureTextbox = this.page.locator('textarea.formInput-signature').first()
    await signatureTextbox.fill(signature)

    const networkSelector = this.page.getByText('Select Network')
    await networkSelector.click()

    // Polygon is selected since Ethereum RPC verification fails in SigTool.
    // For testing purposes, this is not an issue because signing the same message
    // on Ethereum or Polygon yields an identical signature.
    // TODO: Check is Polygon is needed in general, because in the sigtool is already fixed
    let selectedNetwork
    if (ledgerSimulatorControls) {
      selectedNetwork = this.page.locator('.networkName', { hasText: 'Ethereum' })
    } else {
      selectedNetwork = this.page.locator('.networkName', { hasText: 'Polygon' })
    }
    await selectedNetwork.click()

    const verifyButton = this.page.getByRole('button', { name: 'Verify' })
    await verifyButton.click()

    // Here we added a slightly higher timeout as a hotfix, since the public RPCs used in SigTool are sometimes slow to respond.
    // As a better solution, we plan to replace the RPCs with Invictus.
    await expect(this.page.locator('.verifyFeedback-text')).toHaveText('Signature is Valid', {
      timeout: 60000
    })
  }

  /**
   * Checks that the scope shows exactly this token amount and symbol, so `21` fails a check for
   * `1`. They are checked one by one, as the screen shows them in separate elements next to a
   * USD price and an edit button.
   */
  async expectClearSigningTokenAmount(
    scope: Page | Locator,
    amount: string,
    symbol: string,
    message = `The screen should show exactly ${amount} ${symbol}`
  ) {
    await expect(scope.getByText(amount, { exact: true }), message).toBeVisible()
    await expect(scope.getByText(symbol, { exact: true }), message).toBeVisible()
  }

  /**
   * Checks that the humanized row with this label shows exactly this token amount and symbol, in
   * a message or a transaction. The label is matched by the row's test ID and not by its text, as
   * the summary layout hides it for token rows. Pass a call card as the scope when the same label
   * can show more than once.
   */
  async expectClearSigningTokenRow(
    scope: Page | Locator,
    label: string,
    amount: string,
    symbol: string
  ) {
    await this.expectClearSigningTokenAmount(
      scope.getByTestId(selectors.clearSigningRow(label)),
      amount,
      symbol,
      `The "${label}" row should show exactly ${amount} ${symbol}`
    )
  }

  /**
   * Checks that the humanized visualization shows exactly this address. The screen shows it
   * shortened, so the check reads the full address from the test ID.
   */
  async expectClearSigningAddress(scope: Page | Locator, address: string, message?: string) {
    await expect(
      scope.getByTestId(selectors.clearSigningAddress(address)),
      message ?? `The screen should show ${address}`
    ).toBeVisible()
  }

  /** Checks that the humanized row with this label shows exactly this address. */
  async expectClearSigningAddressRow(scope: Page | Locator, label: string, address: string) {
    await this.expectClearSigningAddress(
      scope.getByTestId(selectors.clearSigningRow(label)),
      address,
      `The "${label}" row should show ${address}`
    )
  }
}
