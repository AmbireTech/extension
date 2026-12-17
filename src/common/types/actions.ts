import { Contact } from '@ambire-common/interfaces/addressBook'
import { ConnectionSource, Dapp } from '@ambire-common/interfaces/dapp'
import { Key } from '@ambire-common/interfaces/keystore'
import { NfcExportedKey } from '@common/modules/hardware-wallets/nfc/types'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

type MethodKeys<T> = {
  [K in keyof T]-?: T[K] extends (...args: any[]) => any ? K : never
}[keyof T]

type MethodActionParams = {
  [K in keyof AllControllersMappingType]: {
    ctrlName: K
  } & {
    [M in MethodKeys<AllControllersMappingType[K]>]: {
      method: M
      args: Parameters<Extract<AllControllersMappingType[K][M], (...args: any[]) => any>>
    }
  }[MethodKeys<AllControllersMappingType[K]>]
}[keyof AllControllersMappingType]

export type MethodAction = {
  type: 'method'
  params: MethodActionParams
}

type GetAllControllerNamesAction = {
  type: 'GET_ALL_CONTROLLER_NAMES'
}

type SyncViewRouteAction = {
  type: 'SYNC_VIEW_ROUTE'
  // Only mobile fills in the id. On the extension the port the action came through identifies the
  // view, the same way it works for SET_VIEW_FOCUS.
  params: { id?: string }
}

type InitControllerStateAction = {
  type: 'INIT_CONTROLLER_STATE'
  params: {
    controller: string
  }
}

type InitAllControllersAction = {
  type: 'INIT_ALL_CONTROLLERS'
  params: {
    controllers: (keyof AllControllersMappingType)[]
  }
}

type HandshakeAction = {
  type: 'HANDSHAKE'
}

type UpdateNavigationUrl = {
  type: 'UPDATE_PORT_URL'
  params: { url: string; route?: string; searchParams?: { [key: string]: string } }
}

type UpdateUiViewRoute = {
  type: 'UPDATE_UI_VIEW_ROUTE'
  params: { id: string; route?: string; searchParams?: { [key: string]: string } }
}

type SetViewFocusAction = {
  type: 'SET_VIEW_FOCUS'
  params: { id?: string }
}

// The account picker set up for a hardware wallet. `requestId` is replied to once it is
// done (see `useAccountPickerHardwareInit`).
type MainControllerAccountPickerInitLedgerAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LEDGER'
  params?: { requestId?: string }
}
type MainControllerAccountPickerInitTrezorAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_TREZOR'
  params?: { requestId?: string }
}
type MainControllerAccountPickerInitAmbireIceAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_AMBIRE_ICE'
  params?: { requestId?: string }
}
type AmbireIcePassphraseAnswerAction = {
  type: 'AMBIRE_ICE_PASSPHRASE_ANSWER'
  // null when the user cancelled
  params: { answer: { passphrase: string } | { onDevice: true } | null }
}
type AmbireIceConnectAnswerAction = {
  type: 'AMBIRE_ICE_CONNECT_ANSWER'
  // null when the user cancelled
  params: { answer: 'connected' | 'useTrezor' | null }
}
type MainControllerAccountPickerInitOneKeyAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_ONEKEY'
  params: { preferredDeviceId?: string; requestId?: string }
}
type MainControllerAccountPickerInitLatticeAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_LATTICE'
  params?: { requestId?: string }
}
type MainControllerAccountPickerInitQrWalletAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_QR_WALLET'
  params: { payload: string | Uint8Array; requestId?: string }
}
type MainControllerAccountPickerInitNfcWalletAction = {
  type: 'MAIN_CONTROLLER_ACCOUNT_PICKER_INIT_NFC_WALLET'
  params: { payload: NfcExportedKey; requestId?: string }
}
type MainControllerHandleSignMessage = {
  type: 'MAIN_CONTROLLER_HANDLE_SIGN_MESSAGE'
  params: { signers: { addr: Key['addr']; type: Key['type'] }[] }
}

type DappsControllerRemoveConnectedSiteAction = {
  type: 'DAPPS_CONTROLLER_DISCONNECT_DAPP'
  params: {
    id: Dapp['id']
    url: Dapp['url']
    // Optional: when set, only the matching connection channel is torn down. Omitting
    // it disconnects every active source (web/extension, and ManageApp's Disconnect on mobile).
    source?: ConnectionSource
  }
}

type DappsControllerDisconnectAllDappsAction = {
  type: 'DAPPS_CONTROLLER_DISCONNECT_ALL_DAPPS'
  params: {
    // Optional: when set, only that channel is torn down for every connected dapp
    // (web passes 'injected'). Omitting it disconnects every channel (mobile: WC + injected).
    // Handled in a single action so the per-dapp autoLogin revoke runs sequentially —
    // firing one action per dapp would race the `revokeAllPoliciesForDomain` status lock.
    source?: ConnectionSource
  }
}

type AddressBookControllerAddContact = {
  type: 'ADDRESS_BOOK_CONTROLLER_ADD_CONTACT'
  params: {
    address: Contact['address']
    name: Contact['name']
  }
}
type AddressBookControllerRenameContact = {
  type: 'ADDRESS_BOOK_CONTROLLER_RENAME_CONTACT'
  params: {
    address: Contact['address']
    newName: Contact['name']
  }
}

type ChangeCurrentDappNetworkAction = {
  type: 'CHANGE_CURRENT_DAPP_NETWORK'
  params: { chainId: number; id: string }
}

type OpenExtensionPopupAction = {
  type: 'OPEN_EXTENSION_POPUP'
  params?: {
    /**
     * Set by the UI on Firefox once it has opened the sidebar itself (only the UI can - see
     * useOpenWalletFromClick). On Firefox the background trusts this over its stored side panel
     * mode, so the two can never disagree about what was opened.
     */
    hasOpenedFirefoxSidebar?: boolean
    /**
     * Set by the UI on Chrome once the side panel is open - opened by the UI itself, as the
     * background can't once the user's gesture has gone by, or open already (see `openWallet`).
     * The background doesn't open it again.
     */
    isChromeSidePanelOpen?: boolean
  }
}

/**
 * Sent once by a side panel, right after it connects, so app requests can be shown in the panel of
 * the app's own window (until then the panel doesn't count as open for any specific window).
 */
type SetSidePanelWindowIdAction = {
  type: 'SET_SIDE_PANEL_WINDOW_ID'
  params: { windowId: number }
}

type WindowRemovedAction = {
  type: 'WINDOW_REMOVED'
  params: { id: number }
}

type WebviewOriginChangedAction = {
  type: 'WEBVIEW_ORIGIN_CHANGED'
  params: { previousOrigin: string }
}

type HandleProviderRequestAction = {
  type: 'HANDLE_PROVIDER_REQUEST'
  params: {
    request: {
      method: string
      params?: any
      origin: string
    }
    requestId: number
    providerId: number
    topic: string
    isWalletConnect?: boolean
    isWcAuthenticate?: boolean
    tabId?: number
    /** The chain a WalletConnect request targets - WC dapps switch chains without telling the wallet */
    chainId?: number
    /** Whether the WalletConnect session was paired by an app opened in the in-app browser */
    isWcFromInAppBrowser?: boolean
  }
}

type SetupWcSessionMessengerAction = {
  type: 'SETUP_WC_SESSION_MESSENGER'
  params: {
    url: string
    tabId: number
    topic: string
    chainId: number
    candidateChainIds?: number[]
    name?: string
    icon?: string
    tempSessionTopic?: string
    /** Whether the WalletConnect session was paired by an app opened in the in-app browser */
    isWcFromInAppBrowser?: boolean
  }
}

type RestoreWcSessionsAction = {
  type: 'RESTORE_WC_SESSIONS'
  params: {
    sessions: {
      topic: string
      url: string
      chainId: number
      candidateChainIds?: number[]
      name?: string
      icon?: string
      /** Whether the WalletConnect session was paired by an app opened in the in-app browser */
      isWcFromInAppBrowser?: boolean
    }[]
  }
}

type DisconnectWcSessionAction = {
  type: 'DISCONNECT_WC_SESSION'
  params: {
    topic: string
  }
}

/** A WalletConnect session that ended on its own: deleted by the app or expired */
type WcSessionEndedAction = {
  type: 'WC_SESSION_ENDED'
  params: {
    topic: string
  }
}

type DispatchDappTabFocusAction = {
  type: 'DISPATCH_DAPP_TAB_FOCUS'
  params: {
    targets: { tabId: number; windowId?: number }[]
    delayMs?: number
  }
}

type SetBootPhaseAction = {
  type: 'SET_BOOT_PHASE'
  params: { phase: 'critical' | 'full' }
}

// Mobile-only. The UI reports which controllers currently have at least one
// active `useController` subscriber so the host can skip serializing the state of
// controllers no screen is displaying.
type SetSubscribedControllersAction = {
  type: 'SET_SUBSCRIBED_CONTROLLERS'
  params: { controllers: string[] }
}

// Mobile-only. The UI reports when the stack starts and finishes animating a screen,
// so the host can keep controller updates out of that window - the animation needs the
// JS thread, and so does the next touch.
type SetTransitionStateAction = {
  type: 'SET_TRANSITION_STATE'
  params: { isInFlight: boolean }
}

// Mobile-only, boot profiling. Asks the WebView worker to post its boot marks so
// the RN side can assemble one timeline across both JS realms.
type FlushBootProfileAction = {
  type: 'FLUSH_BOOT_PROFILE'
}

// Mobile-only. Loads the dapp catalog and phishing lists after the dashboard has
// rendered, keeping them off the boot path. Idempotent. The extension loads them on start,
// and only asks for the downloads of Explore from the dashboard (`useStartExploreDownloads`).
type InitDeferredControllersAction = {
  type: 'INIT_DEFERRED_CONTROLLERS'
}

export type Action =
  | UpdateNavigationUrl
  | UpdateUiViewRoute
  | SetViewFocusAction
  | MainControllerAccountPickerInitQrWalletAction
  | MainControllerAccountPickerInitNfcWalletAction
  | MainControllerAccountPickerInitLatticeAction
  | MainControllerAccountPickerInitTrezorAction
  | MainControllerAccountPickerInitAmbireIceAction
  | AmbireIcePassphraseAnswerAction
  | AmbireIceConnectAnswerAction
  | MainControllerAccountPickerInitOneKeyAction
  | MainControllerAccountPickerInitLedgerAction
  | HandshakeAction
  | MainControllerHandleSignMessage
  | DappsControllerRemoveConnectedSiteAction
  | DappsControllerDisconnectAllDappsAction
  | AddressBookControllerAddContact
  | AddressBookControllerRenameContact
  | ChangeCurrentDappNetworkAction
  | OpenExtensionPopupAction
  | SetSidePanelWindowIdAction
  | InitAllControllersAction
  | WindowRemovedAction
  | GetAllControllerNamesAction
  | SyncViewRouteAction
  | InitControllerStateAction
  | HandleProviderRequestAction
  | WebviewOriginChangedAction
  | SetupWcSessionMessengerAction
  | RestoreWcSessionsAction
  | DisconnectWcSessionAction
  | WcSessionEndedAction
  | DispatchDappTabFocusAction
  | SetBootPhaseAction
  | SetSubscribedControllersAction
  | SetTransitionStateAction
  | FlushBootProfileAction
  | InitDeferredControllersAction
