package com.ambire.liveactivity

import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.ServiceCompat
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Keeps the progress notification up while a bridge or a transaction runs. It also runs a
 * headless JS task, because React Native pauses the JS timers of a backgrounded app otherwise,
 * and the controllers need them to keep checking it. The app finishes the task once nothing is
 * left, which stops the service.
 *
 * The task alone isn't enough: React Native fires JS timers on screen frames, which stop when
 * the screen is off and, on some phones (Samsung), as soon as the app is in the background.
 * So the service also ticks on its own and the app checks on every tick.
 */
class BridgeProgressService : HeadlessJsTaskService() {
  private val handler = Handler(Looper.getMainLooper())
  private val tick =
    object : Runnable {
      override fun run() {
        BridgeProgress.onBackgroundTick?.invoke()
        handler.postDelayed(this, TICK_INTERVAL_MS)
      }
    }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val notification = BridgeProgress.buildNotification(this)
    // Started with startForegroundService, so Android ends the app unless the service goes to the
    // foreground, even to stop right away. None is left when the last bridge or transaction
    // ended before this ran (e.g. a transaction on a fast network)
    val serviceType =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0
    ServiceCompat.startForeground(
      this,
      BridgeProgress.NOTIFICATION_ID,
      notification ?: BridgeProgress.buildPlaceholderNotification(this),
      serviceType
    )
    if (notification == null) {
      stopSelf()
      return START_NOT_STICKY
    }

    super.onStartCommand(intent, flags, startId)
    // Started again when the service is, so there is never more than one
    handler.removeCallbacks(tick)
    handler.postDelayed(tick, TICK_INTERVAL_MS)
    // Not restarted after the system kills it: the app restarts it with the next bridge
    return START_NOT_STICKY
  }

  override fun getTaskConfig(intent: Intent?) =
    HeadlessJsTaskConfig(TASK_KEY, Arguments.createMap(), TASK_TIMEOUT_MS, true)

  /** Android 15+ ends data sync services after their daily time limit */
  override fun onTimeout(startId: Int, fgsType: Int) {
    stopSelf()
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    BridgeProgress.onServiceStopped()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }

  companion object {
    /** Registered in bridgeLiveActivities.ts */
    const val TASK_KEY = "AmbireBridgeProgress"
    // Most bridges finish within minutes. After this the regular background checks take over
    const val TASK_TIMEOUT_MS = 30L * 60 * 1000
    // The same as the bridge status checks of the app when it is open (BRIDGE_STATUS_INTERVAL)
    const val TICK_INTERVAL_MS = 10_000L
  }
}
