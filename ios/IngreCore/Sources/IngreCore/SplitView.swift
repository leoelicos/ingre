import Foundation

/// C.1: the iPad split view is off by default: `-IngreSplitView YES` or the INGRE_SPLIT_VIEW
/// condition turns it on (the same pattern as `-IngreTiers`).
public func splitViewEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreSplitView"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

/// Which layout the root shows: the single phone page, or a sidebar with a detail pane.
public enum SplitLayout: Equatable, Sendable {
    case stack
    case split
}

/// The sidebar shows only when the flag is on and the horizontal size class is regular
/// (iPad full screen or a wide Split View). iPhone and iPad Slide Over stay compact: the phone page.
public func splitLayout(enabled: Bool, regularWidth: Bool) -> SplitLayout {
    enabled && regularWidth ? .split : .stack
}

/// The sidebar lists the phone page's sections, top to bottom.
public func splitSidebarSections() -> [PhoneSection] { phoneSections() }

/// What the sidebar has selected, and what the detail pane shows.
public struct SplitViewState: Equatable, Sendable {
    public var selection: PhoneSection?

    /// Starts on Explore, the first section of the phone page.
    public init(selection: PhoneSection? = .explore) {
        self.selection = selection
    }

    /// With nothing selected (the sidebar cleared), the detail pane falls back to Explore.
    public var detail: PhoneSection { selection ?? .explore }
}

public func selectSplitSection(_ state: SplitViewState, _ section: PhoneSection?) -> SplitViewState {
    var next = state
    next.selection = section
    return next
}
