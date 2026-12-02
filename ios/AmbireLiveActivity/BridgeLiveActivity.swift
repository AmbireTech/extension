import ActivityKit
import SwiftUI
import WidgetKit

// The Ambire brand colour, #6000FF
private let brandColor = Color(red: 96 / 255, green: 0, blue: 1)

private struct StatusStyle {
  let symbol: String
  let color: Color
}

private func statusStyle(_ status: String) -> StatusStyle {
  switch status {
  case "success": return StatusStyle(symbol: "checkmark.circle.fill", color: .green)
  case "refunded": return StatusStyle(symbol: "arrow.uturn.backward.circle.fill", color: .orange)
  case "failure": return StatusStyle(symbol: "xmark.circle.fill", color: .red)
  case "unknown": return StatusStyle(symbol: "questionmark.circle.fill", color: .gray)
  default: return StatusStyle(symbol: "arrow.left.arrow.right.circle.fill", color: brandColor)
  }
}

private struct StatusIcon: View {
  let status: String
  var size: CGFloat = 36

  var body: some View {
    let style = statusStyle(status)
    Image(systemName: style.symbol)
      .resizable()
      .scaledToFit()
      .frame(width: size, height: size)
      .foregroundStyle(style.color)
  }
}

private struct BridgeLockScreenView: View {
  let context: ActivityViewContext<BridgeActivityAttributes>

  var body: some View {
    HStack(spacing: 12) {
      StatusIcon(status: context.state.status)
      VStack(alignment: .leading, spacing: 2) {
        Text(context.state.title)
          .font(.headline)
          .lineLimit(1)
        Text(context.attributes.path)
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .lineLimit(1)
        Text(context.state.detail)
          .font(.footnote)
          .foregroundStyle(.secondary)
          .lineLimit(2)
      }
      Spacer(minLength: 0)
    }
    .padding(16)
  }
}

struct BridgeLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: BridgeActivityAttributes.self) { context in
      BridgeLockScreenView(context: context)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          StatusIcon(status: context.state.status, size: 32)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          VStack(spacing: 2) {
            Text(context.state.title)
              .font(.headline)
              .lineLimit(1)
            Text(context.attributes.path)
              .font(.caption)
              .foregroundStyle(.secondary)
              .lineLimit(1)
          }
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(context.state.detail)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .lineLimit(2)
        }
      } compactLeading: {
        StatusIcon(status: context.state.status, size: 20)
      } compactTrailing: {
        Text(context.attributes.path)
          .font(.caption2)
          .lineLimit(1)
          .frame(maxWidth: 64)
      } minimal: {
        StatusIcon(status: context.state.status, size: 20)
      }
      .keylineTint(brandColor)
    }
  }
}
