import Foundation

/// D.5: one semantic icon per web `IngreIcon*` export in `client/src/lib/icon/Icon.tsx`,
/// drawn on iOS with an Apple SF Symbol. See `docs/ICONS.md` for the mapping.
/// Leo, 21 Dec 2026: SF Symbols are allowed on iOS; web keeps its open-source SVGs.
/// Every symbol here is in SF Symbols 4 (iOS 16) or earlier.
public enum IngreIcon: String, CaseIterable, Equatable, Sendable {
    // header
    case logoEgg
    case logoMenuCollapsed
    case chevronDown
    // sidebar
    case recipe
    case search
    case ingredients
    case tapOff
    case pro
    case help
    // recipe, search
    case save
    case spin
    case portion
    // search
    case clearSearch
    // shopping list
    case location
    case serves
    case account

    /// The web component this icon matches.
    public var webExport: String {
        switch self {
        case .logoEgg: "IngreIconLogoEgg"
        case .logoMenuCollapsed: "IngreIconLogoMenuCollapsed"
        case .chevronDown: "IngreIconChevronDown"
        case .recipe: "IngreIconRecipe"
        case .search: "IngreIconSearch"
        case .ingredients: "IngreIconIngredients"
        case .tapOff: "IngreIconTapOff"
        case .pro: "IngreIconPro"
        case .help: "IngreIconHelp"
        case .save: "IngreIconSave"
        case .spin: "IngreIconSpin"
        case .portion: "IngreIconPortion"
        case .clearSearch: "IngreIconClearSearch"
        case .location: "IngreIconLocation"
        case .serves: "IngreIconServes"
        case .account: "IngreIconAccount"
        }
    }

    /// The SF Symbol name. SF Symbols has no egg or cookie, so the brand egg, the
    /// ingredients egg and the recipe cookie use the closest food symbols (open question).
    public var sfSymbol: String {
        switch self {
        case .logoEgg: "frying.pan"
        case .logoMenuCollapsed: "line.3.horizontal"
        case .chevronDown: "chevron.down"
        case .recipe: "fork.knife"
        case .search: "magnifyingglass"
        case .ingredients: "carrot"
        case .tapOff: "checkmark.square"
        case .pro: "star"
        case .help: "info.circle"
        case .save: "square.and.arrow.down"
        case .spin: "arrow.triangle.2.circlepath"
        case .portion: "person.2"
        case .clearSearch: "xmark.circle"
        case .location: "mappin.and.ellipse"
        case .serves: "person.2"
        case .account: "person.circle"
        }
    }
}

/// The `icons` flag (D.5): off unless launched with `-IngreIcons YES`.
public func iconsEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreIcons"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
