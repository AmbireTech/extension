package com.ambire.liveactivity

import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class BridgeActivityState : Record {
  @Field var status: String = "progress"
  @Field var title: String = ""
  @Field var detail: String = ""
}

/**
 * The Android counterpart of the iOS Live Activity: an ongoing progress notification per
 * running bridge, kept up by a foreground service. Same JS interface as on iOS.
 */
class AmbireLiveActivityModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AmbireLiveActivity")

    /** False when the user blocked Ambire's notifications in the system settings */
    Function("areEnabled") {
      NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    /** Shows the bridge, or updates it when it is shown already. Only from the foreground */
    AsyncFunction("start") { routeId: String, path: String, state: BridgeActivityState ->
      BridgeProgress.start(context, routeId, BridgeProgress.Bridge(state.title, path))
    }

    /** The result is posted by the app as a regular notification, so this only removes it */
    AsyncFunction("end") { routeId: String, _: BridgeActivityState ->
      BridgeProgress.end(context, routeId)
    }
  }
}
