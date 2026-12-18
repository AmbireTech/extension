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

const mockSignMessageState: { current: Record<string, unknown> } = { current: {} }

const setMessage = (requestId: string, banners: object[], isHumanizing = false) => {
  mockSignMessageState.current = {
    isInitialized: true,
    statuses: { sign: 'INITIAL' },
    messageToSign: { fromRequestId: requestId, chainId: 1n, content: { kind: 'typedMessage' } },
    humanizedMessage: { warnings: [] },
    isHumanizing,
    banners
  }
}

jest.mock('@common/hooks/useController', () => ({
  __esModule: true,
  default: (name: string, selector?: (state: object) => unknown) => {
    const states: Record<string, object> = {
      SignMessageController: mockSignMessageState.current,
      SelectedAccountController: { account: { addr: '0xsafe', safeCreation: {} } },
      NetworksController: { networks: [{ chainId: 1n }] },
      AccountsController: {
        accountStates: {
          '0xsafe': { '1': { isDeployed: true, threshold: 2, importedAccountKeys: [] } }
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
  default: () => ({ dispatch: jest.fn() })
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
jest.mock('@common/modules/hardware-wallets/hooks/useQrSigningFlow', () => ({
  __esModule: true,
  default: () => ({ signingCleanup: jest.fn(), moveBack: jest.fn() })
}))
jest.mock('@common/components/BottomSheet/useSheetRef', () => ({
  __esModule: true,
  default: () => ({ ref: { current: null }, open: jest.fn(), close: jest.fn() })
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
