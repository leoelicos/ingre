import IngreCore
import SwiftUI

extension View {
    /// C.14: a status line ("Looking up…", "Please confirm.", an error) that VoiceOver speaks when it
    /// appears or changes, instead of changing silently off screen.
    func announcesStatusChanges(of status: String) -> some View {
        onChange(of: status) { _, next in
            let message = next.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !message.isEmpty else { return }
            AccessibilityNotification.Announcement(message).post()
        }
    }
}

/// C.14: Dynamic Type layout safety. A row that lays its children out side by side at ordinary text
/// sizes and stacks them vertically when they no longer fit the width (large accessibility sizes,
/// narrow Split View or Slide Over widths), so nothing is squeezed, truncated or pushed off screen.
struct AdaptiveRow<Content: View>: View {
    var horizontalSpacing: CGFloat = 8
    var verticalSpacing: CGFloat = 4
    var alignment: HorizontalAlignment = .leading
    @ViewBuilder var content: Content

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: horizontalSpacing) { content }
            VStack(alignment: alignment, spacing: verticalSpacing) { content }
        }
    }
}

/// C.14: lays chips out left to right and wraps onto new lines when the next chip does not fit,
/// instead of letting a single HStack run past the edge of the screen.
struct WrappingChipsLayout: Layout {
    var horizontalSpacing: CGFloat = 12
    var verticalSpacing: CGFloat = 4

    private func rows(for subviews: Subviews, width: CGFloat) -> [[(index: Int, size: CGSize)]] {
        var rows: [[(index: Int, size: CGSize)]] = [[]]
        var x: CGFloat = 0
        for (index, subview) in subviews.enumerated() {
            let size = subview.sizeThatFits(.unspecified)
            if !rows[rows.count - 1].isEmpty && x + size.width > width {
                rows.append([])
                x = 0
            }
            rows[rows.count - 1].append((index, size))
            x += size.width + horizontalSpacing
        }
        return rows
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        let rows = rows(for: subviews, width: width)
        var height: CGFloat = 0
        var widest: CGFloat = 0
        for (rowIndex, row) in rows.enumerated() {
            let rowWidth = row.reduce(CGFloat(0)) { $0 + $1.size.width } + CGFloat(max(row.count - 1, 0)) * horizontalSpacing
            widest = max(widest, rowWidth)
            height += row.map(\.size.height).max() ?? 0
            if rowIndex < rows.count - 1 { height += verticalSpacing }
        }
        return CGSize(width: proposal.width ?? widest, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in rows(for: subviews, width: bounds.width) {
            var x = bounds.minX
            let rowHeight = row.map(\.size.height).max() ?? 0
            for item in row {
                subviews[item.index].place(
                    at: CGPoint(x: x, y: y + (rowHeight - item.size.height) / 2),
                    anchor: .topLeading,
                    proposal: ProposedViewSize(item.size)
                )
                x += item.size.width + horizontalSpacing
            }
            y += rowHeight + verticalSpacing
        }
    }
}

/// The closed recipe row's ingredient chips: wrapping, and read by VoiceOver as one list.
struct ClosedRecipeChips: View {
    let names: [String]

    var body: some View {
        WrappingChipsLayout {
            ForEach(closedChips(names), id: \.name) { chip in
                // C.15: chips use the secondary text colour asset
                Text(chip.name).foregroundStyle(IngrePalette.textSecondary).frame(minHeight: 44)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

