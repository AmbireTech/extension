package com.ambire.liveactivity

import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.util.concurrent.ConcurrentHashMap

class BridgeActivityState : Record {
  @Field var status: String = "progress"
  @Field var title: String = ""
  @Field var detail: String = ""
}

/**
 * The Android counterpart of the iOS Live Activity: an ongoing progress notification per
 * running bridge, kept up by a foreground service. Same JS interface as on iOS. Android also
 * shows pending transactions with it.
 */
class AmbireLiveActivityModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val handler = Handler(Looper.getMainLooper())
  // The delays that haven't ended, by the id JS gave them, so a cleared timeout can cancel its own
  private val pendingDelays = ConcurrentHashMap<String, Runnable>()

  override fun definition() = ModuleDefinition {
    Name("AmbireLiveActivity")

    /** Sent while a bridge or a transaction runs, as the app's own timers may be paused */
    Events("onBackgroundTick")

    OnCreate { BridgeProgress.onBackgroundTick = { sendEvent("onBackgroundTick") } }

    OnDestroy { BridgeProgress.onBackgroundTick = null }

    /**
     * Resolves after the delay, also in the background, where React Native fires no timers
     * (they run on screen frames). Used by backgroundTimers.ts
     */
    AsyncFunction("delay") { delayId: String, delayMs: Double, promise: Promise ->
      val end = Runnable {
        pendingDelays.remove(delayId)
        promise.resolve(null)
      }
      pendingDelays[delayId] = end
      handler.postDelayed(end, delayMs.toLong())
    }

    /** Ends a delay right away, for a timeout cleared before it fired. A no-op once it ended */
    Function("cancelDelay") { delayId: String ->
      val end = pendingDelays.remove(delayId) ?: return@Function
      handler.removeCallbacks(end)
      // Resolved, so the JS promise doesn't stay pending. JS skips the timeout it belonged to
      end.run()
    }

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
