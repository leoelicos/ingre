// C.8: offline-first local store. The saved copy of the list and extras; SwiftData storage is in the app.
import Foundation

// Line, StoredRecipe and ListMemory declare Codable in Phone.swift, where Swift can synthesise it.

/// What the app keeps on the device between launches.
public struct LocalSnapshot: Codable, Equatable, Sendable {
    public var memory: ListMemory
    public var extras: [String]

    public static let empty = LocalSnapshot(memory: ListMemory(), extras: [])

    public init(memory: ListMemory, extras: [String]) {
        self.memory = memory
        self.extras = extras
    }

    /// Missing or unreadable data gives nil, so the app starts empty.
    public static func decode(_ data: Data?) -> LocalSnapshot? {
        guard let data else { return nil }
        return try? JSONDecoder().decode(LocalSnapshot.self, from: data)
    }
}

/// C.8: saving the list on the device is off by default; `-IngreLocalStore YES` (UI tests) or the
/// INGRE_LOCAL_STORE condition turns it on.
public func localStoreEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreLocalStore"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
