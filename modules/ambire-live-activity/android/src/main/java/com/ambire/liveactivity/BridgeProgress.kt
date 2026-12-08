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

/** The running bridges and transactions, shared by the module and the service that shows them */
internal object BridgeProgress {
  const val NOTIFICATION_ID = 6000
  /** Created by the app (nativeNotifications.ts), so its name is translated */
  private const val CHANNEL_ID = "bridge-progress"
  /** The app's channel for finished swaps and bridges (nativeNotifications.ts) */
  private const val RESULT_CHANNEL_ID = "bridges"
  /** With the route id, tells each bridge's result apart from the progress and from each other */
  private const val RESULT_TAG_PREFIX = "bridge-result-"
  // The Ambire brand colour
  private const val BRAND_COLOR = 0xFF6000FF.toInt()

  data class Bridge(val title: String, val path: String)

  private val bridges = LinkedHashMap<String, Bridge>()
  private var isServiceRunning = false

  /** Called by the service on every tick while it runs. Set by the module, which forwards it to JS */
  @Volatile var onBackgroundTick: (() -> Unit)? = null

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

  /**
   * Ends the bridge and shows its result in place of its progress, as a notification the user
   * can dismiss. False when the bridge isn't shown (e.g. the service stopped after its time
   * limit), so the app posts the result itself.
   */
  @Synchronized
  fun finish(context: Context, routeId: String, title: String, detail: String): Boolean {
    if (!bridges.containsKey(routeId)) return false

    end(context, routeId)
    post(context, RESULT_TAG_PREFIX + routeId, buildResultNotification(context, title, detail))
    return true
  }

  @Synchronized
  fun onServiceStopped() {
    isServiceRunning = false
    // Given up after the time limit, so a new bridge starts the service again
    bridges.clear()
  }

  /** Shows the bridge or transaction started last. Null when there is none */
  @Synchronized
  fun buildNotification(context: Context): Notification? {
    val bridge = bridges.values.lastOrNull() ?: return null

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
      .setContentIntent(getContentIntent(context))
      .build()
  }

  /** Shown by the service only for the moment it takes to stop, when nothing is left to show */
  fun buildPlaceholderNotification(context: Context): Notification =
    NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(getSmallIcon(context))
      .setColor(BRAND_COLOR)
      .setSilent(true)
      .build()

  private fun buildResultNotification(context: Context, title: String, detail: String) =
    NotificationCompat.Builder(context, RESULT_CHANNEL_ID)
      .setSmallIcon(getSmallIcon(context))
      .setColor(BRAND_COLOR)
      .setContentTitle(title)
      .setContentText(detail)
      .setStyle(NotificationCompat.BigTextStyle().bigText(detail))
      .setAutoCancel(true)
      .setContentIntent(getContentIntent(context))
      .build()

  private fun updateNotification(context: Context) {
    val notification = buildNotification(context) ?: return
    post(context, null, notification)
  }

  private fun post(context: Context, tag: String?, notification: Notification) {
    val canPost =
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
        PackageManager.PERMISSION_GRANTED
    if (canPost) NotificationManagerCompat.from(context).notify(tag, NOTIFICATION_ID, notification)
  }

  private fun getContentIntent(context: Context): PendingIntent? {
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
    return launchIntent?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
  }

  // The app's white notification icon, found by name as it lives in the app's resources
  private fun getSmallIcon(context: Context): Int {
    val iconId = context.resources.getIdentifier("ic_notification", "drawable", context.packageName)
    return if (iconId != 0) iconId else context.applicationInfo.icon
  }
}
