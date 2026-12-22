import Foundation

/// The native client side of the shared household list (C.13). The server side is A.3 (open
/// PR #329): a household of people with one shared list. These are pure helpers: the requests
/// match the web operations, the answers are read the same way, and updates arrive by polling
/// only (no WebSockets, no subscriptions). No screen is wired to them yet.

/// How often a screen showing the list asks the server again. The plan allows up to 10 seconds.
public let householdPollSeconds = 5

public struct Household: Equatable, Sendable {
    public let id: String
    public let inviteCode: String
    public let memberCount: Int
    public init(id: String, inviteCode: String, memberCount: Int) {
        self.id = id
        self.inviteCode = inviteCode
        self.memberCount = memberCount
    }
}

public struct HouseholdItem: Equatable, Sendable {
    public let id: String
    public let name: String
    public let ingredientId: String?
    public let checked: Bool
    public init(id: String, name: String, ingredientId: String?, checked: Bool) {
        self.id = id
        self.name = name
        self.ingredientId = ingredientId
        self.checked = checked
    }
}

public enum HouseholdError: Error, Equatable, Sendable {
    case server(String)
}

private let itemFields = "_id name ingredientId checked"

public let getHouseholdQuery = "query GetHousehold { getHousehold { _id inviteCode memberCount } }"
public let getHouseholdItemsQuery = "query GetHouseholdItems { getHouseholdItems { \(itemFields) } }"
public let addHouseholdItemMutation = "mutation AddHouseholdItem($name: String!, $ingredientId: String) { addHouseholdItem(name: $name, ingredientId: $ingredientId) { \(itemFields) } }"
public let setHouseholdItemCheckedMutation = "mutation SetHouseholdItemChecked($itemId: ID!, $checked: Boolean!) { setHouseholdItemChecked(itemId: $itemId, checked: $checked) { \(itemFields) } }"
public let removeHouseholdItemMutation = "mutation RemoveHouseholdItem($itemId: ID!) { removeHouseholdItem(itemId: $itemId) }"

private func requestBody(_ query: String, _ variables: [String: Any] = [:]) -> Data {
    let body: [String: Any] = ["query": query, "variables": variables]
    return (try? JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])) ?? Data()
}

public func householdBody() -> Data { requestBody(getHouseholdQuery) }
public func householdItemsBody() -> Data { requestBody(getHouseholdItemsQuery) }

public func addHouseholdItemBody(name: String, ingredientId: String?) -> Data {
    var variables: [String: Any] = ["name": name]
    variables["ingredientId"] = ingredientId ?? NSNull()
    return requestBody(addHouseholdItemMutation, variables)
}

public func setHouseholdItemCheckedBody(itemId: String, checked: Bool) -> Data {
    requestBody(setHouseholdItemCheckedMutation, ["itemId": itemId, "checked": checked])
}

public func removeHouseholdItemBody(itemId: String) -> Data {
    requestBody(removeHouseholdItemMutation, ["itemId": itemId])
}

/// The `data` object of an answer, or the first error's message as a thrown error.
private func answerData(_ data: Data) throws -> [String: Any] {
    guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
        throw HouseholdError.server("unreadable response")
    }
    if let errors = json["errors"] as? [[String: Any]], let first = errors.first {
        throw HouseholdError.server(first["message"] as? String ?? "error")
    }
    guard let object = json["data"] as? [String: Any] else { throw HouseholdError.server("unreadable response") }
    return object
}

private func item(_ row: [String: Any]) -> HouseholdItem? {
    guard let id = row["_id"] as? String, !id.isEmpty, let name = row["name"] as? String else { return nil }
    return HouseholdItem(
        id: id,
        name: name,
        ingredientId: row["ingredientId"] as? String,
        checked: (row["checked"] as? Bool) ?? false
    )
}

/// The household you are in, or nil when you are in none.
public func parseHousehold(_ data: Data) throws -> Household? {
    let object = try answerData(data)
    guard object.keys.contains("getHousehold") else { throw HouseholdError.server("unreadable response") }
    guard let row = object["getHousehold"] as? [String: Any] else { return nil }
    guard let id = row["_id"] as? String, let code = row["inviteCode"] as? String else {
        throw HouseholdError.server("unreadable response")
    }
    return Household(id: id, inviteCode: code, memberCount: (row["memberCount"] as? Int) ?? 0)
}

/// The shared list. A row without an id is skipped.
public func parseHouseholdItems(_ data: Data) throws -> [HouseholdItem] {
    guard let rows = try answerData(data)["getHouseholdItems"] as? [[String: Any]] else {
        throw HouseholdError.server("unreadable response")
    }
    return rows.compactMap(item)
}

/// What the screen shows after a poll: the new list, or the last one when the poll failed.
public func afterPoll(current: [HouseholdItem], result: Result<[HouseholdItem], Error>) -> [HouseholdItem] {
    if case .success(let items) = result { return items }
    return current
}

/// Optimistic changes: the list as it will look once the server agrees. If the server refuses,
/// the screen goes back to the list it had before the change.
public func optimisticallyChecked(_ items: [HouseholdItem], itemId: String, checked: Bool) -> [HouseholdItem] {
    items.map {
        $0.id == itemId ? HouseholdItem(id: $0.id, name: $0.name, ingredientId: $0.ingredientId, checked: checked) : $0
    }
}

public func optimisticallyRemoved(_ items: [HouseholdItem], itemId: String) -> [HouseholdItem] {
    items.filter { $0.id != itemId }
}

public func optimisticallyAdded(_ items: [HouseholdItem], name: String, tempId: String) -> [HouseholdItem] {
    let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty { return items }
    return items + [HouseholdItem(id: tempId, name: trimmed, ingredientId: nil, checked: false)]
}
