import ActivityKit

/// What a bridge's Live Activity shows. Must stay identical to the copy in the app's native
/// module (modules/ambire-live-activity), because ActivityKit matches the two by name and shape.
/// The texts arrive translated from the app, so the widget only lays them out.
struct BridgeActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// "progress", "success", "refunded", "failure" or "unknown" (the app lost track of it)
    var status: String
    var title: String
    var detail: String
  }

  var routeId: String
  /// For example "Base → Arbitrum"
  var path: String
}
