/**
 * @jest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'

import { DAPP_VERIFICATION_BANNER_IDS } from '@ambire-common/interfaces/dapp'
import { ADDRESS_CHECK_BANNER_IDS } from '@ambire-common/interfaces/phishing'

import useSignMessage from './useSignMessage'

const FLAGGED_ADDRESS_BANNER = { id: ADDRESS_CHECK_BANNER_IDS.BLACKLISTED, type: 'error' }
const LOADING_APP_BANNER = { id: DAPP_VERIFICATION_BANNER_IDS.LOADING, type: 'warning' }
const CONFIRM_BEFORE_SIGN_WARNING = {
  content: 'You give items with this order and get nothing back.',
  code: 'NOTHING_IN_RETURN',
  promptBefore: ['sign']
}
const SIGN_MESSAGE_ACTION = 'MAIN_CONTROLLER_HANDLE_SIGN_MESSAGE'

const mockSignMessageState: { current: Record<string, unknown> } = { current: {} }
const SAFE_ACCOUNT = { addr: '0xsafe', safeCreation: {} }
const mockAccount: { current: object } = { current: SAFE_ACCOUNT }
const mockImportedAccountKeys: { current: object[] } = { current: [] }
const mockDispatch = jest.fn()
const mockOpenSheet = jest.fn()

const setMessage = (
  requestId: string,
  banners: object[],
  isHumanizing = false,
  warnings: object[] = []
) => {
  mockSignMessageState.current = {
    isInitialized: true,
    statuses: { sign: 'INITIAL' },
    messageToSign: { fromRequestId: requestId, chainId: 1n, content: { kind: 'typedMessage' } },
    humanizedMessage: { warnings },
    isHumanizing,
    banners
  }
}

jest.mock('@common/hooks/useController', () => ({
  __esModule: true,
  default: (name: string, selector?: (state: object) => unknown) => {
    const states: Record<string, object> = {
      SignMessageController: mockSignMessageState.current,
      SelectedAccountController: { account: mockAccount.current },
      NetworksController: { networks: [{ chainId: 1n }] },
      AccountsController: {
        accountStates: {
          '0xsafe': {
            '1': {
              isDeployed: true,
              threshold: 2,
              importedAccountKeys: mockImportedAccountKeys.current
            }
          }
        }
      },
      RequestsController: { currentUserRequest: null },
      DappsController: { dapps: [] }
    }
    const state = states[name]!

    return { state: selector ? selector(state) : state, dispatch: jest.fn() }
  }
}))
jest.mock('@common/hooks/useControllersMiddleware', () => ({
  __esModule: true,
  default: () => ({ dispatch: mockDispatch })
}))
jest.mock('@common/hooks/useDappInfo/useDappInfo', () => ({
  __esModule: true,
  default: () => ({ name: '', icon: '' })
}))
jest.mock('@common/hooks/useSigningAuth', () => ({
  __esModule: true,
  default: () => ({ requestSigningAuth: () => false })
}))
jest.mock('@common/hooks/useToast', () => ({
  __esModule: true,
  default: () => ({ addToast: jest.fn() })
}))
jest.mock('@common/hooks/useUnsupportedAccountKeys', () => ({
  __esModule: true,
  default: () => []
}))
// Resolve to .web.ts files, which jest can't find, so the mocks are virtual
jest.mock(
  '@common/modules/hardware-wallets/hooks/useLedger',
  () => ({ __esModule: true, default: () => ({ isLedgerConnected: false }) }),
  { virtual: true }
)
jest.mock(
  '@common/modules/hardware-wallets/hooks/useOneKey',
  () => ({ __esModule: true, default: () => ({ ensureOneKeyAccess: jest.fn() }) }),
  { virtual: true }
)
// The Trezor Suite info sheet, which the user continues past or closes
const mockEnsureTrezorSuiteInfoSeen = jest.fn<Promise<boolean>, []>()
jest.mock(
  '@common/modules/hardware-wallets/components/TrezorSuiteInfoSheet/trezorSuiteInfoPrompt',
  () => ({ ensureTrezorSuiteInfoSeen: () => mockEnsureTrezorSuiteInfoSeen() })
)
jest.mock('@common/modules/hardware-wallets/hooks/useQrSigningFlow', () => ({
  __esModule: true,
  default: () => ({ signingCleanup: jest.fn(), moveBack: jest.fn() })
}))
jest.mock('@common/components/BottomSheet/useSheetRef', () => ({
  __esModule: true,
  default: () => ({ ref: { current: null }, open: mockOpenSheet, close: jest.fn() })
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

const mockHookResult = { current: null as ReturnType<typeof useSignMessage> | null }
let root: ReturnType<typeof createRoot>

const Consumer = () => {
  // eslint-disable-next-line react-hooks/immutability
  mockHookResult.current = useSignMessage()
  return null
}

const render = () => act(() => root.render(createElement(Consumer)))

const getHookResult = () => {
  if (!mockHookResult.current) throw new Error('useSignMessage did not run')
  return mockHookResult.current
}

const holdToProceed = () => act(() => getHookResult().acknowledgeBanners())

describe('useSignMessage - hold to proceed with a Safe', () => {
  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    root = createRoot(document.createElement('div'))
  })

  afterEach(() => act(() => root.unmount()))

  it('asks for another hold when a new warning shows up after the first one', () => {
    setMessage('request-1', [LOADING_APP_BANNER])
    render()
    expect(getHookResult().shouldHoldToProceedWithSafe).toBe(true)

    holdToProceed()
    expect(getHookResult().shouldHoldToProceedWithSafe).toBe(false)

    setMessage('request-1', [FLAGGED_ADDRESS_BANNER])
    render()
    expect(getHookResult().shouldHoldToProceedWithSafe).toBe(true)
    expect(getHookResult().holdToProceedButtonType).toBe('dangerFilled')
  })

  it('asks for another hold on the next request, even if its warning is the same', () => {
    setMessage('request-1', [FLAGGED_ADDRESS_BANNER])
    render()
    holdToProceed()
    expect(getHookResult().shouldHoldToProceedWithSafe).toBe(false)

    setMessage('request-2', [FLAGGED_ADDRESS_BANNER])
    render()
    expect(getHookResult().shouldHoldToProceedWithSafe).toBe(true)
  })

  it('keeps signing disabled while the message is prepared, as its warnings are not known yet', () => {
    setMessage('request-1', [], true)
    render()

    expect(getHookResult().isResolveActionDisabled).toBe(true)
    expect(getHookResult().notReadyButtonText).toBe('Preparing...')
  })
})

describe('useSignMessage - the message is replaced while signing waits for the user', () => {
  const INTERNAL_KEY = { addr: '0xkey', type: 'internal' } as const
  const TREZOR_KEY = { addr: '0xtrezor', type: 'trezor' } as const
  const LATTICE_KEY = { addr: '0xlattice', type: 'lattice' } as const

  const getSignRequest1 = (signer: { addr: string; type: string }) => ({
    type: SIGN_MESSAGE_ACTION,
    params: { fromRequestId: 'request-1', signers: [signer] }
  })

  const getSignDispatches = () =>
    mockDispatch.mock.calls.filter(([action]) => action.type === SIGN_MESSAGE_ACTION)

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    root = createRoot(document.createElement('div'))
    mockDispatch.mockClear()
    mockOpenSheet.mockClear()
    mockEnsureTrezorSuiteInfoSeen.mockReset().mockResolvedValue(true)
  })

  afterEach(() => {
    act(() => root.unmount())
    mockAccount.current = SAFE_ACCOUNT
    mockImportedAccountKeys.current = []
  })

  it('sends the message Sign was pressed for after the key is picked', async () => {
    mockAccount.current = { addr: '0xsafe' }
    mockImportedAccountKeys.current = [TREZOR_KEY, LATTICE_KEY]
    setMessage('request-1', [])
    render()
    act(() => getHookResult().signWithDefaultSignerIfPossible())
    expect(getHookResult().isChooseSignerShown).toBe(true)

    setMessage('request-2', [])
    render()
    // Async, as signing with a Trezor first waits for the Trezor Suite info sheet
    await act(async () => getHookResult().setSigner(TREZOR_KEY.addr, TREZOR_KEY.type))

    expect(getSignDispatches()).toEqual([[getSignRequest1(TREZOR_KEY)]])
  })

  it('sends nothing when the Trezor Suite info sheet is closed instead of continued', async () => {
    mockEnsureTrezorSuiteInfoSeen.mockResolvedValue(false)
    setMessage('request-1', [])
    render()

    await act(async () => getHookResult().signWithKey(TREZOR_KEY.addr, TREZOR_KEY.type))

    expect(mockEnsureTrezorSuiteInfoSeen).toHaveBeenCalledTimes(1)
    expect(getSignDispatches()).toEqual([])
  })

  it('sends the message Sign was pressed for after its warning is confirmed', () => {
    setMessage('request-1', [], false, [CONFIRM_BEFORE_SIGN_WARNING])
    render()
    act(() => getHookResult().signWithKey(INTERNAL_KEY.addr, INTERNAL_KEY.type))
    expect(mockOpenSheet).toHaveBeenCalledTimes(1)

    setMessage('request-2', [], false, [CONFIRM_BEFORE_SIGN_WARNING])
    render()
    act(() => getHookResult().confirmWarning())

    expect(getSignDispatches()).toEqual([[getSignRequest1(INTERNAL_KEY)]])
  })
})
