import { EventEmitterRegistryController } from '@ambire-common/controllers/eventEmitterRegistry/eventEmitterRegistry'

import { IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY } from '../../constants'
import { NotificationsController, NotificationsKeyValueStore } from './NotificationsController'

import type { NotificationPermission } from '../../services/nativeNotifications'

const createStore = (): NotificationsKeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return {
    data,
    getString: (key) => data.get(key),
    set: (key, value) => {
      data.set(key, value)
    },
    remove: (key) => {
      data.delete(key)
    }
  }
}

const createRelayer = () => ({
  putDevice: jest.fn().mockResolvedValue(undefined),
  deleteDevice: jest.fn().mockResolvedValue(undefined),
  putSafes: jest.fn().mockResolvedValue(undefined),
  postLiveActivity: jest.fn().mockResolvedValue(undefined),
  deleteLiveActivity: jest.fn().mockResolvedValue(undefined)
})

const createController = ({
  store = createStore(),
  relayer = createRelayer(),
  pushToken = 'push-token' as string | null,
  getPermission = jest.fn<Promise<NotificationPermission>, []>().mockResolvedValue('granted')
} = {}) => {
  const controller = new NotificationsController({
    eventEmitterRegistry: new EventEmitterRegistryController(() => {}),
    store,
    relayer,
    getPushToken: async () => pushToken,
    getPermission,
    getLanguage: () => 'en',
    platform: 'ios',
    appVersion: '7.0.0'
  })

  return { controller, store, relayer, getPermission }
}

describe('NotificationsController', () => {
  it('starts off, with news and offers on for when the user turns it on', async () => {
    const { controller, relayer } = createController()
    await controller.waitForRegistrationSync()

    expect(controller.settings.isEnabled).toBe(false)
    expect(controller.settings.categories.marketing).toBe(true)
    expect(controller.registrationStatus).toBe('off')
    expect(relayer.putDevice).not.toHaveBeenCalled()
  })

  it('registers only the token, the device details and the server-sent categories', async () => {
    const { controller, relayer } = createController()
    controller.setEnabled(true)
    await controller.waitForRegistrationSync()

    expect(relayer.putDevice).toHaveBeenCalledTimes(1)
    const [installation, registration] = relayer.putDevice.mock.calls[0]
    expect(installation.id).toMatch(/^[0-9a-f]{32}$/)
    expect(registration).toEqual({
      token: 'push-token',
      platform: 'ios',
      appVersion: '7.0.0',
      language: 'en',
      // `transactions` is on too, but it never involves the relayer
      categories: ['marketing']
    })
    expect(controller.registrationStatus).toBe('registered')
  })

  it('does not send an unchanged registration again on the next app start', async () => {
    const store = createStore()
    const first = createController({ store })
    first.controller.setEnabled(true)
    await first.controller.waitForRegistrationSync()

    const second = createController({ store })
    await second.controller.waitForRegistrationSync()

    expect(second.relayer.putDevice).not.toHaveBeenCalled()
    expect(second.controller.registrationStatus).toBe('registered')
  })

  it('forgets that the dashboard banner was closed once notifications are turned on', async () => {
    const store = createStore()
    store.set(IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY, 'true')
    const { controller } = createController({ store })

    controller.setEnabled(false)
    expect(store.data.has(IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY)).toBe(true)

    controller.setEnabled(true)
    expect(store.data.has(IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY)).toBe(false)
    await controller.waitForRegistrationSync()
  })

  it('removes the device from the relayer when the user turns the servers off', async () => {
    const { controller, relayer, store } = createController()
    controller.setEnabled(true)
    await controller.waitForRegistrationSync()
    controller.setUseAmbireServers(false)
    await controller.waitForRegistrationSync()

    expect(relayer.deleteDevice).toHaveBeenCalledTimes(1)
    expect(store.data.has('registration')).toBe(false)
    expect(controller.registrationStatus).toBe('off')
    // Notifications from the app itself keep working
    expect(controller.canPost('transactions')).toBe(true)
  })

  describe('when the phone blocks notifications', () => {
    const SAFES = {
      safes: [
        {
          chainId: 8453,
          address: '0x0000000000000000000000000000000000000001',
          tag: 'ab'.repeat(16)
        }
      ],
      texts: {
        title: 'Your Safe needs your signature',
        body: 'A Safe you sign for has a new request.'
      }
    }

    it('acts as off when the user turned them on but the phone blocks them', async () => {
      const getPermission = jest.fn<Promise<NotificationPermission>, []>()
      getPermission.mockResolvedValue('denied')
      const { controller, relayer } = createController({ getPermission })
      controller.setEnabled(true)
      await controller.waitForRegistrationSync()

      expect(controller.settings.isEnabled).toBe(true)
      expect(controller.isOn).toBe(false)
      expect(controller.canPost('transactions')).toBe(false)
      expect(relayer.putDevice).not.toHaveBeenCalled()
      expect(controller.registrationStatus).toBe('off')
    })

    it('removes the device and its Safes once blocked, and registers again once allowed', async () => {
      const getPermission = jest.fn<Promise<NotificationPermission>, []>()
      getPermission.mockResolvedValue('granted')
      const { controller, relayer, store } = createController({ getPermission })
      controller.setSafes(SAFES)
      controller.setEnabled(true)
      await controller.waitForRegistrationSync()
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(true)

      getPermission.mockResolvedValue('denied')
      await controller.refreshPermission()
      await controller.waitForRegistrationSync()
      expect(relayer.deleteDevice).toHaveBeenCalledTimes(1)
      expect(store.data.has('registration')).toBe(false)
      expect(store.data.has('safes')).toBe(false)
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(false)
      expect(controller.registrationStatus).toBe('off')

      getPermission.mockResolvedValue('granted')
      await controller.refreshPermission()
      await controller.waitForRegistrationSync()
      expect(relayer.putDevice).toHaveBeenCalledTimes(2)
      expect(relayer.putSafes).toHaveBeenCalledTimes(2)
      expect(controller.registrationStatus).toBe('registered')
    })

    it('calls the relayer only when the permission changes', async () => {
      const { controller, relayer } = createController()
      controller.setEnabled(true)
      await controller.waitForRegistrationSync()
      await controller.refreshPermission()
      await controller.waitForRegistrationSync()

      expect(relayer.putDevice).toHaveBeenCalledTimes(1)
      expect(relayer.deleteDevice).not.toHaveBeenCalled()
    })

    it('keeps the device when the permission cannot be read on the next app start', async () => {
      const store = createStore()
      const first = createController({ store })
      first.controller.setEnabled(true)
      await first.controller.waitForRegistrationSync()

      const getPermission = jest.fn<Promise<NotificationPermission>, []>()
      getPermission.mockRejectedValue(new Error('unavailable'))
      jest.spyOn(console, 'log').mockImplementation(() => {})
      const { controller, relayer } = createController({ store, getPermission })
      await controller.waitForRegistrationSync()

      expect(controller.permission).toBeNull()
      expect(relayer.deleteDevice).not.toHaveBeenCalled()
      expect(store.data.has('registration')).toBe(true)
      expect(controller.emittedErrors.at(-1)?.level).toBe('silent')
    })
  })

  it('reports no-token and calls nothing when the platform gives no push token', async () => {
    const { controller, relayer } = createController({ pushToken: null })
    controller.setEnabled(true)
    await controller.waitForRegistrationSync()

    expect(relayer.putDevice).not.toHaveBeenCalled()
    expect(controller.registrationStatus).toBe('no-token')
  })

  it('registers again with the new token when it changes', async () => {
    const { controller, relayer } = createController()
    controller.setEnabled(true)
    await controller.waitForRegistrationSync()
    controller.onPushTokenChanged('new-token')
    await controller.waitForRegistrationSync()

    expect(relayer.putDevice).toHaveBeenCalledTimes(2)
    expect(relayer.putDevice.mock.calls[1][1].token).toBe('new-token')
  })

  it('marks the registration as failed and emits a silent error when the relayer fails', async () => {
    const relayer = createRelayer()
    relayer.putDevice.mockRejectedValueOnce(new Error('503'))
    const { controller } = createController({ relayer })
    jest.spyOn(console, 'log').mockImplementation(() => {})
    await controller.waitForRegistrationSync()
    controller.setEnabled(true)
    await controller.waitForRegistrationSync()

    expect(controller.registrationStatus).toBe('failed')
    expect(controller.emittedErrors.at(-1)?.level).toBe('silent')
  })

  it('keeps the defaults for categories the stored settings do not have yet', () => {
    const store = createStore()
    store.set('settings', JSON.stringify({ isEnabled: true, categories: { marketing: false } }))
    const { controller } = createController({ store })

    expect(controller.settings.categories).toEqual({
      marketing: false,
      transactions: true,
      bridges: true,
      safe: true
    })
    expect(controller.settings.useAmbireServers).toBe(true)
  })

  describe('instant Safe notifications', () => {
    const SAFES = {
      safes: [
        {
          chainId: 8453,
          address: '0x0000000000000000000000000000000000000001',
          tag: 'ab'.repeat(16)
        }
      ],
      texts: {
        title: 'Your Safe needs your signature',
        body: 'A Safe you sign for has a new request.'
      }
    }

    it('sends the Safes once the device is registered, and only when they change', async () => {
      const { controller, relayer } = createController()
      controller.setSafes(SAFES)
      await controller.waitForRegistrationSync()
      expect(relayer.putSafes).not.toHaveBeenCalled()

      controller.setEnabled(true)
      await controller.waitForRegistrationSync()
      expect(relayer.putSafes).toHaveBeenCalledTimes(1)
      expect(relayer.putSafes.mock.calls[0][1]).toEqual(SAFES)
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(true)

      controller.setSafes({ ...SAFES })
      await controller.waitForRegistrationSync()
      expect(relayer.putSafes).toHaveBeenCalledTimes(1)
    })

    it('sends no Safes while Safe signatures is off', async () => {
      const { controller, relayer } = createController()
      controller.setSafes(SAFES)
      controller.setEnabled(true)
      controller.setCategoryEnabled('safe', false)
      await controller.waitForRegistrationSync()

      expect(relayer.putSafes).toHaveBeenLastCalledWith(expect.anything(), { ...SAFES, safes: [] })
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(false)
    })

    it('leaves the Safes to the phone when the servers are off, and sends them again after', async () => {
      const { controller, relayer, store } = createController()
      controller.setSafes(SAFES)
      controller.setEnabled(true)
      await controller.waitForRegistrationSync()

      controller.setUseAmbireServers(false)
      await controller.waitForRegistrationSync()
      expect(relayer.deleteDevice).toHaveBeenCalledTimes(1)
      expect(store.data.has('safes')).toBe(false)
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(false)

      controller.setUseAmbireServers(true)
      await controller.waitForRegistrationSync()
      expect(relayer.putSafes).toHaveBeenCalledTimes(2)
    })

    it('keeps the device registered when sending the Safes fails', async () => {
      const relayer = createRelayer()
      relayer.putSafes.mockRejectedValue(new Error('503'))
      const { controller } = createController({ relayer })
      controller.setSafes(SAFES)
      controller.setEnabled(true)
      await controller.waitForRegistrationSync()

      expect(controller.registrationStatus).toBe('registered')
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(false)
    })

    it('BUG: leaves the Safes to the relayer on the next app start, before and after a failed update', async () => {
      const store = createStore()
      const first = createController({ store })
      first.controller.setSafes(SAFES)
      first.controller.setEnabled(true)
      await first.controller.waitForRegistrationSync()

      // a new token makes the next start update the device, which fails
      const relayer = createRelayer()
      relayer.putDevice.mockRejectedValue(new Error('503'))
      const { controller } = createController({ store, relayer, pushToken: 'new-push-token' })
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(true)

      await controller.waitForRegistrationSync()
      expect(controller.registrationStatus).toBe('failed')
      expect(controller.areSafeRequestsNotifiedByRelayer).toBe(true)
    })
  })
})
