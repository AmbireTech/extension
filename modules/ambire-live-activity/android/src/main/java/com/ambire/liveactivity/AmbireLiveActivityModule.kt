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

    /** Sent while a bridge runs, so the app checks it even when its own timers are paused */
    Events("onBackgroundTick")

    OnCreate { BridgeProgress.onBackgroundTick = { sendEvent("onBackgroundTick") } }

    OnDestroy { BridgeProgress.onBackgroundTick = null }

    /** False when the user blocked Ambire's notifications in the system settings */
    Function("areEnabled") {
      NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    /** Shows the bridge, or updates it when it is shown already. Only from the foreground */
    AsyncFunction("start") { routeId: String, path: String, state: BridgeActivityState ->
      BridgeProgress.start(context, routeId, BridgeProgress.Bridge(state.title, path))
    }

    /** Removes the bridge. Used while the app is open, which shows the result itself */
    AsyncFunction("end") { routeId: String, _: BridgeActivityState ->
      BridgeProgress.end(context, routeId)
    }

    /**
     * Shows the bridge's result in place of its progress. False when the bridge isn't shown,
     * so the app posts the result itself. Android only
     */
    AsyncFunction("finish") { routeId: String, state: BridgeActivityState ->
      BridgeProgress.finish(context, routeId, state.title, state.detail)
    }
  }
}
