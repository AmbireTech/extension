import selectors from 'constants/selectors'

import { expect, Route } from '@playwright/test'

import { BasePage } from './basePage'

/** A request that left the browser */
export interface OutgoingRequest {
  url: URL
  headers: Record<string, string>
}

/** The requests that `recordOutgoingRequests` records, and how to stop recording them */
export interface OutgoingRequestsRecording {
  /** Fills up as the requests come */
  requests: OutgoingRequest[]
  /** Removes the route, so it doesn't stay for the next test of a shared session */
  stop: () => Promise<void>
}

/** Settings > Privacy: the privacy modes, the opt-outs and the RPC of each network */
export class PrivacyPage extends BasePage {
  /** Opens Settings > Privacy. Starts from the dashboard. */
  async openPrivacySettings() {
    await this.click(selectors.dashboard.hamburgerButton)
    await this.checkUrl('/settings/general')
    await this.click(selectors.settings.navLink('opt-outs'))
    await this.checkUrl('/settings/opt-outs')
  }

  /** Turns on max privacy from Get started, before any account is added */
  async turnOnMaxPrivacyOnGetStarted() {
    await this.click(selectors.getStarted.setUpPrivacyButton)
    await this.turnOnMaxPrivacy()
    await expect(
      this.page.getByTestId(selectors.getStarted.setUpPrivacyButton),
      'Get started says that max privacy is on'
    ).toContainText('Max privacy on')
  }

  async turnOnMaxPrivacy() {
    await this.click(selectors.privacy.modeTab('max'))
    await this.click(selectors.privacy.turnOnMaxPrivacyButton)

    // The sheet opens only once the wallet says max privacy is on
    await this.click(selectors.privacy.maxPrivacyGotItButton)
    await this.waitForSheetsClosed()
  }

  async expectMaxPrivacyIsOn() {
    await this.click(selectors.privacy.modeTab('max'))
    await expect(
      this.page.getByText('Max privacy is on', { exact: true }),
      'Settings > Privacy says that max privacy is on'
    ).toBeVisible()
    await expect(this.page.getByTestId(selectors.privacy.turnOnMaxPrivacyButton)).toBeHidden()
  }

  /** Opens Custom > Network connection, the list of every network and the RPC it uses */
  async openNetworkConnection() {
    await this.click(selectors.privacy.modeTab('custom'))
    await this.click(selectors.privacy.networkConnectionButton)
    await this.checkUrl('/settings/opt-outs/network-connection')
  }

  /** Opens the sheet that picks the RPC of a network. Starts on Custom > Network connection. */
  async openNetworkRpcSheet(chainId: bigint | number) {
    await this.click(selectors.privacy.networkConnectionRow(chainId))
    await expect(this.page.getByTestId(selectors.privacy.rpcUrlInput)).toBeVisible()
  }

  /** Types an RPC address in the open RPC sheet and adds it, which also asks the RPC its chain */
  async addRpcUrl(rpcUrl: string) {
    await this.page.getByTestId(selectors.privacy.rpcUrlInput).fill(rpcUrl)
    await this.click(selectors.privacy.rpcAddButton)
  }

  /** An RPC address in the list of the open RPC sheet */
  getListedRpcUrl(rpcUrl: string) {
    // The sheet's hidden copy, which it measures its height with, lists the same addresses
    return this.page.getByText(rpcUrl, { exact: true }).filter({ visible: true })
  }

  /** Turns off an option of the Custom privacy tab, by the feature flag it sets */
  async turnOffOptOut(flag: string) {
    const toggle = this.page.getByTestId(selectors.privacy.optOutToggle(flag))
    await toggle.click()
    await expect(
      toggle.locator(selectors.toggleCheckbox),
      `${flag} is turned off`
    ).not.toBeChecked()
  }

  /** The checkbox that is checked while an option of the Custom privacy tab is on */
  getOptOutCheckbox(flag: string) {
    return this.page
      .getByTestId(selectors.privacy.optOutToggle(flag))
      .locator(selectors.toggleCheckbox)
  }

  /** The swap providers of the Custom privacy tab that are on */
  getSwapProvidersOn() {
    return this.page
      .locator(selectors.privacy.swapProviderToggles)
      .locator(`${selectors.toggleCheckbox}:checked`)
  }

  /** Turns off every swap provider of the Custom privacy tab that is on */
  async turnOffSwapProviders() {
    const toggles = this.page.locator(selectors.privacy.swapProviderToggles)
    await expect(toggles.first()).toBeVisible()

    for (const toggle of await toggles.all()) {
      if (await toggle.locator(selectors.toggleCheckbox).isChecked()) await toggle.click()
    }
    await expect(this.getSwapProvidersOn(), 'Every swap provider is turned off').toHaveCount(0)
  }

  /**
   * Records every request that leaves the browser from now on, the service worker's too,
   * whatever its type: an image or a font can leak as much as a fetch. Call `stop` once the
   * requests are read.
   */
  async recordOutgoingRequests(): Promise<OutgoingRequestsRecording> {
    const requests: OutgoingRequest[] = []
    const isWebRequest = (url: URL) => url.protocol === 'http:' || url.protocol === 'https:'
    const recordRequest = async (route: Route) => {
      const request = route.request()
      requests.push({ url: new URL(request.url()), headers: request.headers() })
      // The routes added before this one, like the broadcast mock, still answer it
      await route.fallback()
    }

    await this.context.route(isWebRequest, recordRequest)

    return { requests, stop: () => this.context.unroute(isWebRequest, recordRequest) }
  }
}
