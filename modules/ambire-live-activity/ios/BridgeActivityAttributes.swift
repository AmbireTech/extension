import ActivityKit

/// What a bridge's Live Activity shows. Must stay identical to the copy in the widget
/// extension (ios/AmbireLiveActivity), because ActivityKit matches the two by name and shape.
/// The texts arrive translated from the app, so the widget only lays them out.
struct BridgeActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// "progress", "success", "refunded" or "failure"
    var status: String
    var title: String
    var detail: String
  }

  var routeId: String
  /// For example "Base → Arbitrum"
  var path: String
}
