import { fetchWithTimeout } from '@ambire-common/utils/fetch'

import type { NotificationCategory } from '../constants'

/**
 * Random per install, and unrelated to the keystore or the analytics instance id, so the
 * relayer cannot tie a registered device to anything else it knows.
 */
export interface NotificationsInstallation {
  id: string
  secret: string
}

/** Everything the relayer gets about a device. No addresses, accounts or balances */
export interface DeviceRegistration {
  token: string
  platform: 'ios' | 'android'
  appVersion: string
  language: string
  categories: NotificationCategory[]
}

/** What a Live Activity shows, in the texts of the app's language */
export interface LiveActivityContentState {
  status: string
  title: string
  detail: string
}

/**
 * One bridge's Live Activity, for the relayer to end while the app is closed. No device,
 * installation or account goes with it, so it can't be tied to anything else. LI.FI finds the
 * bridge by its transaction and bridge name, Bungee by its quote id
 */
export type LiveActivityRegistration = {
  token: string
  txHash: string
  fromChainId: number
  toChainId: number
  endStates: {
    success: LiveActivityContentState
    refunded: LiveActivityContentState
    /** Used for Bungee bridges only, as LI.FI doesn't report failed ones */
    failure: LiveActivityContentState
  }
} & ({ provider: 'lifi'; bridge: string } | { provider: 'bungee'; quoteId: string })

/**
 * The Safes this phone can sign for, for the relayer to notify about their new requests right
 * away, and the push's texts in the app's language. Only Safes, never the user's other accounts
 */
export interface SafesRegistration {
  /** `tag`: random, put in the Safe's push instead of the Safe, see safeTags.ts */
  safes: { chainId: number; address: string; tag: string }[]
  texts: { title: string; body: string }
}

export interface NotificationsRelayer {
  putDevice: (
    installation: NotificationsInstallation,
    registration: DeviceRegistration
  ) => Promise<void>
  deleteDevice: (installation: NotificationsInstallation) => Promise<void>
  /** Replaces the Safes of a registered device. An empty list stops their notifications */
  putSafes: (installation: NotificationsInstallation, safes: SafesRegistration) => Promise<void>
  postLiveActivity: (registration: LiveActivityRegistration) => Promise<void>
  deleteLiveActivity: (token: string) => Promise<void>
}

const throwIfNotOk = async (response: Response, action: string) => {
  if (response.ok) return

  throw new Error(`Notifications relayer: ${action} failed with status ${response.status}`)
}

// The registration syncs run one after another, so a hung request would block every later one
const RELAYER_REQUEST_TIMEOUT_MS = 15_000

/**
 * Calls the relayer with the plain global fetch on purpose: the controllers' fetch adds
 * the analytics headers to Ambire API calls, which would link the push token to the
 * analytics instance id.
 */
const callRelayer = (url: string, options: RequestInit): Promise<Response> =>
  fetchWithTimeout(fetch, url, options, RELAYER_REQUEST_TIMEOUT_MS)

export const createNotificationsRelayer = (relayerUrl: string): NotificationsRelayer => ({
  putDevice: async (installation, registration) => {
    const response = await callRelayer(`${relayerUrl}/notifications/devices/${installation.id}`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-installation-secret': installation.secret
      },
      body: JSON.stringify(registration)
    })
    await throwIfNotOk(response, 'registering the device')
  },
  deleteDevice: async (installation) => {
    const response = await callRelayer(`${relayerUrl}/notifications/devices/${installation.id}`, {
      method: 'DELETE',
      headers: { 'x-installation-secret': installation.secret }
    })
    // Already gone counts as done
    if (response.status === 404) return
    await throwIfNotOk(response, 'removing the device')
  },
  putSafes: async (installation, safes) => {
    const response = await callRelayer(
      `${relayerUrl}/notifications/devices/${installation.id}/safes`,
      {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
          'x-installation-secret': installation.secret
        },
        body: JSON.stringify(safes)
      }
    )
    await throwIfNotOk(response, 'registering the Safes')
  },
  postLiveActivity: async (registration) => {
    const response = await callRelayer(`${relayerUrl}/live-activities`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(registration)
    })
    await throwIfNotOk(response, 'registering the Live Activity')
  },
  deleteLiveActivity: async (token) => {
    const response = await callRelayer(`${relayerUrl}/live-activities/${token}`, {
      method: 'DELETE'
    })
    await throwIfNotOk(response, 'removing the Live Activity')
  }
})
