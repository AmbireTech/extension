import { stopAmbireServersOnMaxPrivacy } from './maxPrivacyNotifications'

const createFeatureFlags = ({ isReady, maxPrivacy }: { isReady: boolean; maxPrivacy: boolean }) => {
  const listeners: (() => void)[] = []
  return {
    isReady,
    maxPrivacy,
    onUpdate: (listener: () => void) => {
      listeners.push(listener)
      return () => {}
    },
    update(changes: { isReady?: boolean; maxPrivacy?: boolean }) {
      Object.assign(this, changes)
      listeners.forEach((listener) => listener())
    }
  }
}

const createNotifications = (useAmbireServers: boolean) => {
  const notifications = {
    settings: { useAmbireServers },
    setUseAmbireServers: jest.fn((isOn: boolean) => {
      notifications.settings = { useAmbireServers: isOn }
    })
  }
  return notifications
}

const start = (
  featureFlags: ReturnType<typeof createFeatureFlags>,
  notifications: ReturnType<typeof createNotifications>
) => stopAmbireServersOnMaxPrivacy({ featureFlags, notifications } as any)

describe('stopAmbireServersOnMaxPrivacy', () => {
  it('turns Use Ambire servers off when max privacy turns on', () => {
    const featureFlags = createFeatureFlags({ isReady: true, maxPrivacy: false })
    const notifications = createNotifications(true)
    start(featureFlags, notifications)

    featureFlags.update({ maxPrivacy: true })

    expect(notifications.setUseAmbireServers).toHaveBeenCalledWith(false)
  })

  it('turns them off when max privacy turns on after the saved privacy is read', () => {
    const featureFlags = createFeatureFlags({ isReady: false, maxPrivacy: false })
    const notifications = createNotifications(true)
    start(featureFlags, notifications)

    featureFlags.update({ isReady: true })
    featureFlags.update({ maxPrivacy: true })

    expect(notifications.setUseAmbireServers).toHaveBeenCalledWith(false)
  })

  it('leaves them on when the saved privacy is read with max privacy on', () => {
    const featureFlags = createFeatureFlags({ isReady: false, maxPrivacy: false })
    const notifications = createNotifications(true)
    start(featureFlags, notifications)

    featureFlags.update({ isReady: true, maxPrivacy: true })

    expect(notifications.setUseAmbireServers).not.toHaveBeenCalled()
  })

  it('leaves them on when the user turns them back on under max privacy', () => {
    const featureFlags = createFeatureFlags({ isReady: true, maxPrivacy: false })
    const notifications = createNotifications(true)
    start(featureFlags, notifications)
    featureFlags.update({ maxPrivacy: true })

    notifications.settings = { useAmbireServers: true }
    featureFlags.update({})

    expect(notifications.setUseAmbireServers).toHaveBeenCalledTimes(1)
  })

  it('changes nothing when they are already off', () => {
    const featureFlags = createFeatureFlags({ isReady: true, maxPrivacy: false })
    const notifications = createNotifications(false)
    start(featureFlags, notifications)

    featureFlags.update({ maxPrivacy: true })

    expect(notifications.setUseAmbireServers).not.toHaveBeenCalled()
  })
})
