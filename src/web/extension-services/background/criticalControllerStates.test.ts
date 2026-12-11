import type { IEventEmitterRegistryController } from '@ambire-common/interfaces/eventEmitter'
import { createFeatureFlagsWithPendingRead } from '@common/utils/featureFlags.testHarness'
import type { Port, PortMessenger } from '@web/extension-services/messengers'

import { sendCriticalControllerStates } from './criticalControllerStates'

const flushPromises = () => new Promise((resolve) => setImmediate(resolve))

const createView = (controllers: object[]) => {
  const port = { id: 1 } as unknown as Port
  const pm = { ports: [port], sendToPort: jest.fn() }
  const eventEmitterRegistry = {
    values: () => controllers
  } as unknown as IEventEmitterRegistryController

  return {
    sendToPort: pm.sendToPort,
    push: () =>
      sendCriticalControllerStates({
        pm: pm as unknown as PortMessenger,
        port,
        eventEmitterRegistry
      })
  }
}

const accounts = { name: 'AccountsController', toJSON: () => ({ isReady: true, accounts: [] }) }

describe('sendCriticalControllerStates', () => {
  // A state pushed before the load would carry the default flags, and the view would take it for
  // a ready one
  it('pushes no critical state until the saved feature flags load', async () => {
    const { featureFlags, releaseRead } = createFeatureFlagsWithPendingRead({ tokenPrices: false })
    const { sendToPort, push } = createView([accounts, featureFlags])

    const pushed = push()
    await flushPromises()

    expect(sendToPort).not.toHaveBeenCalled()

    releaseRead()
    await pushed

    const flagsState = sendToPort.mock.calls.find(
      ([, , { method }]) => method === 'FeatureFlagsController'
    )?.[2].params
    expect(flagsState).toMatchObject({ isReady: true, flags: { tokenPrices: false } })
    expect(sendToPort.mock.calls.map(([, , { method }]) => method)).toContain('AccountsController')
  })

  // The view then shows its loading-failed screen instead of running with the default flags
  it('pushes nothing when the saved feature flags fail to load', async () => {
    const readError = new Error('storage is unavailable')
    const { featureFlags, failRead } = createFeatureFlagsWithPendingRead()
    const { sendToPort, push } = createView([accounts, featureFlags])

    const pushed = push()
    failRead(readError)

    await expect(pushed).rejects.toBe(readError)
    expect(sendToPort).not.toHaveBeenCalled()
  })
})
