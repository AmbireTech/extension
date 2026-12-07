import { AccountOpStatus } from '@ambire-common/libs/accountOp/types'

import {
  getRouteNotification,
  getTransactionNotification,
  startActivityNotifications
} from './activityNotifications'

const appStateListeners: ((state: string) => void)[] = []
const mockAppState = { currentState: 'active' }

jest.mock('react-native', () => ({
  AppState: {
    get currentState() {
      return mockAppState.currentState
    },
    addEventListener: (_event: string, listener: (state: string) => void) => {
      appStateListeners.push(listener)
      return { remove: () => appStateListeners.splice(appStateListeners.indexOf(listener), 1) }
    }
  }
}))

jest.mock('@common/config/localization', () => ({
  __esModule: true,
  default: {
    t: (text: string, values: Record<string, string> = {}) =>
      Object.entries(values).reduce(
        (result, [key, value]) => result.split(`{{${key}}}`).join(value),
        text
      )
  }
}))

const setAppState = (state: string) => {
  mockAppState.currentState = state
  appStateListeners.forEach((listener) => listener(state))
}

const createOp = (id: string, status: AccountOpStatus, identifier = `0x${id}`) =>
  ({
    id,
    accountAddr: '0xAccount',
    chainId: 8453n,
    status,
    identifiedBy: { type: 'Transaction', identifier }
  }) as any

const createRoute = (activeRouteId: string, routeStatus: string, identifier?: string) =>
  ({
    activeRouteId,
    routeStatus,
    identifiedBy: identifier ? { type: 'Transaction', identifier } : null,
    toAsset: { symbol: 'USDC' },
    fromAsset: { symbol: 'USDC' },
    route: { fromChainId: 8453, toChainId: 42161 }
  }) as any

const createMainCtrl = () => {
  const activityListeners: (() => void)[] = []
  const swapListeners: (() => void)[] = []
  const finishedOpsListeners: ((ops: any[]) => void)[] = []
  const ctrl = {
    allOps: [] as any[],
    activeRoutes: [] as any[],
    networks: {
      networks: [
        { chainId: 8453n, name: 'Base' },
        { chainId: 42161n, name: 'Arbitrum' }
      ]
    },
    activity: {
      get broadcastedButNotConfirmed() {
        return {
          '0xAccount': ctrl.allOps.filter(
            (op) => op.status === AccountOpStatus.BroadcastedButNotConfirmed
          )
        }
      },
      onUpdate: (listener: () => void) => {
        activityListeners.push(listener)
        return () => {}
      }
    },
    swapAndBridge: {
      get activeRoutes() {
        return ctrl.activeRoutes
      },
      onUpdate: (listener: () => void) => {
        swapListeners.push(listener)
        return () => {}
      }
    },
    onAccountOpsFinalized: (listener: (ops: any[]) => void) => {
      finishedOpsListeners.push(listener)
      return () => {}
    },
    emitActivity: () => activityListeners.forEach((listener) => listener()),
    // As MainController does once activity has the final status of the ops
    finishOps: (ops: any[]) => {
      const finishedIds = new Set(ops.map(({ id }) => id))
      ctrl.allOps = [...ctrl.allOps.filter(({ id }) => !finishedIds.has(id)), ...ops]
      activityListeners.forEach((listener) => listener())
      finishedOpsListeners.forEach((listener) => listener(ops))
    },
    emitSwap: () => swapListeners.forEach((listener) => listener())
  }
  return ctrl
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('activity notifications', () => {
  afterEach(() => {
    appStateListeners.length = 0
    mockAppState.currentState = 'active'
  })

  it('words a confirmed, a failed and a stuck transaction, and nothing for the rest', () => {
    expect(getTransactionNotification(AccountOpStatus.Success, 'Base')?.body).toBe(
      'Your transaction on Base went through.'
    )
    expect(getTransactionNotification(AccountOpStatus.Failure, 'Base')?.title).toBe(
      'Transaction failed'
    )
    expect(getTransactionNotification(AccountOpStatus.BroadcastButStuck, 'Base')?.title).toBe(
      'Transaction is taking longer'
    )
    expect(getTransactionNotification(AccountOpStatus.Rejected, 'Base')).toBeNull()
  })

  it('tells a swap from a bridge and names where the tokens arrived', () => {
    const getNetworkName = (chainId: bigint) => (chainId === 42161n ? 'Arbitrum' : 'Base')
    expect(getRouteNotification(createRoute('1', 'completed'), getNetworkName)).toEqual({
      category: 'bridges',
      title: 'Bridge done',
      body: 'USDC arrived on Arbitrum.'
    })

    const swap = { ...createRoute('2', 'failed'), route: { fromChainId: 1, toChainId: 1 } }
    expect(getRouteNotification(swap, getNetworkName)?.title).toBe('Swap failed')
  })

  it('posts nothing for transactions that finish while the app is open', async () => {
    const mainCtrl = createMainCtrl()
    const notify = jest.fn()
    mainCtrl.allOps = [createOp('a', AccountOpStatus.BroadcastedButNotConfirmed)]
    startActivityNotifications({
      mainCtrl: mainCtrl as any,
      isRouteNotifiedElsewhere: () => false,
      notify,
      onHasPendingChange: jest.fn(),
      onError: jest.fn()
    })

    mainCtrl.finishOps([createOp('a', AccountOpStatus.Success)])
    await flush()

    expect(notify).not.toHaveBeenCalled()
  })

  it('posts for a transaction that finishes after the app went to the background', async () => {
    const mainCtrl = createMainCtrl()
    const notify = jest.fn()
    mainCtrl.allOps = [createOp('a', AccountOpStatus.BroadcastedButNotConfirmed)]
    startActivityNotifications({
      mainCtrl: mainCtrl as any,
      isRouteNotifiedElsewhere: () => false,
      notify,
      onHasPendingChange: jest.fn(),
      onError: jest.fn()
    })
    setAppState('background')

    mainCtrl.finishOps([createOp('a', AccountOpStatus.Success)])
    mainCtrl.emitActivity()
    await flush()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][0].title).toBe('Transaction confirmed')
  })

  it('posts only the bridge notification, not one for its transaction', async () => {
    const mainCtrl = createMainCtrl()
    const notify = jest.fn()
    mainCtrl.allOps = [createOp('a', AccountOpStatus.BroadcastedButNotConfirmed, '0xbridge')]
    mainCtrl.activeRoutes = [createRoute('route-1', 'in-progress', '0xbridge')]
    startActivityNotifications({
      mainCtrl: mainCtrl as any,
      isRouteNotifiedElsewhere: () => false,
      notify,
      onHasPendingChange: jest.fn(),
      onError: jest.fn()
    })
    setAppState('background')

    mainCtrl.finishOps([createOp('a', AccountOpStatus.Success, '0xbridge')])
    mainCtrl.activeRoutes = [createRoute('route-1', 'completed', '0xbridge')]
    mainCtrl.emitSwap()
    await flush()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][0].title).toBe('Bridge done')
  })

  it('posts nothing for a bridge whose result is shown in place of its progress', async () => {
    const mainCtrl = createMainCtrl()
    const notify = jest.fn()
    mainCtrl.activeRoutes = [createRoute('route-1', 'in-progress', '0xbridge')]
    startActivityNotifications({
      mainCtrl: mainCtrl as any,
      notify,
      isRouteNotifiedElsewhere: (routeId) => routeId === 'route-1',
      onHasPendingChange: jest.fn(),
      onError: jest.fn()
    })
    setAppState('background')

    mainCtrl.activeRoutes = [createRoute('route-1', 'completed', '0xbridge')]
    mainCtrl.emitSwap()
    await flush()

    expect(notify).not.toHaveBeenCalled()
  })

  it('reports whether anything is still pending, so a background wake-up can skip the boot', async () => {
    const mainCtrl = createMainCtrl()
    const onHasPendingChange = jest.fn()
    mainCtrl.allOps = [createOp('a', AccountOpStatus.BroadcastedButNotConfirmed)]
    startActivityNotifications({
      mainCtrl: mainCtrl as any,
      isRouteNotifiedElsewhere: () => false,
      notify: jest.fn(),
      onHasPendingChange,
      onError: jest.fn()
    })
    setAppState('background')
    expect(onHasPendingChange).toHaveBeenLastCalledWith(true)

    mainCtrl.finishOps([createOp('a', AccountOpStatus.Success)])
    await flush()
    expect(onHasPendingChange).toHaveBeenLastCalledWith(false)
    expect(onHasPendingChange).toHaveBeenCalledTimes(2)
  })
})
