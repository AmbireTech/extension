package com.ambire.liveactivity

import android.Manifest
import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/** The running bridges, shared by the module and the service that shows them */
internal object BridgeProgress {
  const val NOTIFICATION_ID = 6000
  /** Created by the app (nativeNotifications.ts), so its name is translated */
  private const val CHANNEL_ID = "bridge-progress"
  // The Ambire brand colour
  private const val BRAND_COLOR = 0xFF6000FF.toInt()

  data class Bridge(val title: String, val path: String)

  private val bridges = LinkedHashMap<String, Bridge>()
  private var isServiceRunning = false

  @Synchronized
  fun start(context: Context, routeId: String, bridge: Bridge) {
    bridges[routeId] = bridge
    if (isServiceRunning) {
      updateNotification(context)
      return
    }

    isServiceRunning = true
    ContextCompat.startForegroundService(context, Intent(context, BridgeProgressService::class.java))
  }

  @Synchronized
  fun end(context: Context, routeId: String) {
    if (bridges.remove(routeId) == null) return
    // With no bridge left, the app finishes the service's task and the service stops
    if (bridges.isNotEmpty()) updateNotification(context)
  }

  @Synchronized
  fun onServiceStopped() {
    isServiceRunning = false
    // Given up after the time limit, so a new bridge starts the service again
    bridges.clear()
  }

  /** Shows the bridge started last. Null when there is none */
  @Synchronized
  fun buildNotification(context: Context): Notification? {
    val bridge = bridges.values.lastOrNull() ?: return null
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }

    return NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(getSmallIcon(context))
      .setColor(BRAND_COLOR)
      .setContentTitle(bridge.title)
      .setContentText(bridge.path)
      .setStyle(NotificationCompat.ProgressStyle().setProgressIndeterminate(true))
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setRequestPromotedOngoing(true)
      .setContentIntent(contentIntent)
      .build()
  }

  private fun updateNotification(context: Context) {
    val notification = buildNotification(context) ?: return
    val canPost =
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
        PackageManager.PERMISSION_GRANTED
    if (canPost) NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
  }

  // The app's white notification icon, found by name as it lives in the app's resources
  private fun getSmallIcon(context: Context): Int {
    val iconId = context.resources.getIdentifier("ic_notification", "drawable", context.packageName)
    return if (iconId != 0) iconId else context.applicationInfo.icon
  }
}
