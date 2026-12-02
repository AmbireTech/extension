import ActivityKit
import ExpoModulesCore

struct BridgeActivityState: Record {
  @Field var status: String = "progress"
  @Field var title: String = ""
  @Field var detail: String = ""

  var contentState: BridgeActivityAttributes.ContentState {
    BridgeActivityAttributes.ContentState(status: status, title: title, detail: detail)
  }
}

/// Starts, updates and ends the Live Activity of each bridge, found by its route id, so
/// the app needs to keep no activity ids of its own, even across restarts.
public class AmbireLiveActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AmbireLiveActivity")

    /// False when the user turned Live Activities off for Ambire in the system settings
    Function("areEnabled") {
      ActivityAuthorizationInfo().areActivitiesEnabled
    }

    /// Shows the bridge, or updates it when it is already shown. iOS allows starting
    /// a Live Activity only while the app is in the foreground.
    AsyncFunction("start") { (routeId: String, path: String, state: BridgeActivityState) async throws in
      if let activity = Self.findActivity(routeId) {
        await activity.update(ActivityContent(state: state.contentState, staleDate: nil))
        return
      }

      _ = try Activity.request(
        attributes: BridgeActivityAttributes(routeId: routeId, path: path),
        content: ActivityContent(state: state.contentState, staleDate: nil),
        pushType: nil
      )
    }

    /// The route ids of the bridges shown and not ended yet, also those started in an
    /// earlier session of the app
    Function("getRouteIds") {
      Activity<BridgeActivityAttributes>.activities
        .filter { $0.activityState == .active || $0.activityState == .stale }
        .map { $0.attributes.routeId }
    }

    /// Shows the final state and lets iOS keep it on the Lock Screen until the user
    /// removes it, for up to 4 hours
    AsyncFunction("end") { (routeId: String, state: BridgeActivityState) async in
      await Self.findActivity(routeId)?.end(
        ActivityContent(state: state.contentState, staleDate: nil),
        dismissalPolicy: .default
      )
    }
  }

  private static func findActivity(_ routeId: String) -> Activity<BridgeActivityAttributes>? {
    Activity<BridgeActivityAttributes>.activities.first { $0.attributes.routeId == routeId }
  }
}
