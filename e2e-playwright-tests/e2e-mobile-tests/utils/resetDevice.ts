import { execSync } from 'child_process'
import { join } from 'path'

import type { Device, Screen } from 'mobilewright'

const ANDROID_HOME = process.env.ANDROID_HOME ?? join(process.env.HOME ?? '', 'Library/Android/sdk')
const ADB_BIN = join(ANDROID_HOME, 'platform-tools', 'adb')

/**
 * Wipes the app's local state and relaunches it.
 * Extracted from auth.spec.ts's original inline `beforeEach` so every other feature spec
 * (add account, gas tank, transfer, swap & bridge) can start from the same clean slate without
 * duplicating the ADB/simctl reset logic.
 */
export async function resetAppToCleanState({
  screen,
  device,
  bundleId,
  projectName
}: {
  screen: Screen
  device: Device
  bundleId: string | undefined
  projectName: string
}): Promise<void> {
  if (!bundleId) throw new Error(`No bundleId configured for project "${projectName}"`)

  if (projectName === 'android') {
    // `pm clear` wipes all app data and force-stops it; relaunch for a clean start.
    execSync(`"${ADB_BIN}" shell pm clear ${bundleId}`)
    await device.launchApp(bundleId)

    // A system dialog can appear right after clearing data — dismiss it if present.
    const systemDialogOkButton = screen.getByTestId('android:id/button1')
    if (await systemDialogOkButton.count()) await systemDialogOkButton.tap()

    // The OS's "Android App Compatibility" 16 KB page-size warning (not an app bug - it's
    // flagging the build's native .so libraries aren't yet 16KB-aligned) is tracked by the
    // system/package manager, not app data, so `pm clear` above doesn't suppress it and it
    // can reappear on a fresh launch. "Don't Show Again" persists the dismissal at the OS
    // level, unlike "OK", so later resets on this same device/emulator stop hitting it too.
    const dontShowAgainButton = screen.getByText('Don’t Show Again').or(screen.getByText("Don't Show Again"))
    if (await dontShowAgainButton.count()) await dontShowAgainButton.tap()
  }

  if (projectName === 'ios') {
    // mobilewright has no equivalent for clearAppData()/pm-clear, but xcrun simctl does -
    // clearing just the app data container
    await device.terminateApp(bundleId).catch(() => {})
    const dataContainer = execSync(`xcrun simctl get_app_container ${device.id} ${bundleId} data`)
      .toString()
      .trim()
    execSync(`rm -rf "${dataContainer}"`)
    await device.launchApp(bundleId)
  }
}
