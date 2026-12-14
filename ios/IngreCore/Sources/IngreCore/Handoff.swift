import Foundation

/// C.20: Handoff for the recipe someone has open. The app tells the system what is on screen
/// (an NSUserActivity), and another device signed in to the same Apple account can pick it up.
/// Behind a flag, off by default. It carries only the catalogue recipe id, and uses no web address.

public let recipeActivityType = "com.leoelicos.ingre.viewing-recipe"

public struct RecipeActivity: Equatable, Sendable {
    public let activityType: String
    public let title: String
    public let userInfo: [String: String]
    public let isEligibleForHandoff: Bool
}

public func recipeActivity(id: String, name: String) -> RecipeActivity {
    RecipeActivity(activityType: recipeActivityType, title: name, userInfo: ["recipeId": id], isEligibleForHandoff: true)
}

/// The recipe id in a handed-off activity, or nil when it is missing or empty.
public func recipeId(fromUserInfo userInfo: [AnyHashable: Any]?) -> String? {
    guard let id = userInfo?["recipeId"] as? String, !id.isEmpty else { return nil }
    return id
}

/// The recipe that is open now: the one just opened, none after it is closed, and unchanged when
/// another recipe is closed.
public func currentRecipeId(afterToggling id: String, nowOpen: Bool, current: String?) -> String? {
    if nowOpen { return id }
    return current == id ? nil : current
}

/// `-IngreHandoff YES` or the INGRE_HANDOFF condition turns Handoff on.
public func handoffEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreHandoff"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
