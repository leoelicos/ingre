// C.5: shared recipe URLs. Payload parsing and the queue, testable on Linux.
import Foundation

/// Finds the first http(s) URL in a shared payload (a bare URL or text containing one).
/// Returns nil when there is no web URL.
public func sharedRecipeURL(from payload: String) -> String? {
    let trimmed = payload.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else { return nil }
    for token in trimmed.split(whereSeparator: { $0.isWhitespace }) {
        let candidate = String(token).trimmingCharacters(in: CharacterSet(charactersIn: "<>()[]\"'.,;"))
        let lower = candidate.lowercased()
        guard lower.hasPrefix("http://") || lower.hasPrefix("https://") else { continue }
        guard let url = URL(string: candidate), let host = url.host, !host.isEmpty else { continue }
        return url.absoluteString
    }
    return nil
}

/// C.5: the most shared recipe URLs kept waiting at once. When a new URL arrives and the queue is
/// full, the oldest waiting URL is dropped so the queue cannot grow without bound.
public let sharedRecipeQueueLimit = 20

/// Recipe URLs waiting to be imported, in the order they were shared.
public struct SharedRecipeQueue: Codable, Equatable, Sendable {
    public private(set) var urls: [String]

    public init(urls: [String] = []) {
        var seen: [String] = []
        for url in urls {
            if let clean = sharedRecipeURL(from: url), clean == url, !seen.contains(clean) {
                seen.append(clean)
            }
        }
        // Keep the newest entries when a stored queue is over the limit.
        if seen.count > sharedRecipeQueueLimit {
            seen.removeFirst(seen.count - sharedRecipeQueueLimit)
        }
        self.urls = seen
    }

    public var isEmpty: Bool { urls.isEmpty }

    /// Adds the web URL found in the payload, unless it is already queued. Returns the URL, or nil if none.
    /// A new URL added to a full queue drops the oldest waiting URL.
    @discardableResult
    public mutating func enqueue(payload: String) -> String? {
        guard let url = sharedRecipeURL(from: payload) else { return nil }
        if !urls.contains(url) {
            urls.append(url)
            if urls.count > sharedRecipeQueueLimit {
                urls.removeFirst(urls.count - sharedRecipeQueueLimit)
            }
        }
        return url
    }

    public mutating func remove(_ url: String) {
        urls.removeAll { $0 == url }
    }

    /// Removes and returns the oldest waiting URL, or nil when nothing is waiting.
    @discardableResult
    public mutating func dequeue() -> String? {
        guard !urls.isEmpty else { return nil }
        return urls.removeFirst()
    }

    /// Removes every waiting URL.
    public mutating func clear() {
        urls.removeAll()
    }

    private enum CodingKeys: String, CodingKey { case urls }

    /// Decoding goes through init(urls:), so invalid or repeated entries are dropped.
    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(urls: try container.decodeIfPresent([String].self, forKey: .urls) ?? [])
    }

    /// Missing or unreadable data gives an empty queue.
    public static func decode(_ data: Data?) -> SharedRecipeQueue {
        guard let data, let queue = try? JSONDecoder().decode(SharedRecipeQueue.self, from: data) else {
            return SharedRecipeQueue()
        }
        return queue
    }
}

/// C.5: the App Group shared by the app, the list widget and the Safari Share Extension.
public let sharedRecipeAppGroup = "group.com.leoelicos.ingre"

/// C.5: the App Group UserDefaults key holding the encoded queue of shared recipe URLs.
public let sharedRecipeQueueKey = "sharedRecipeQueue"

/// C.5: the queue of shared recipe URLs in the App Group's UserDefaults.
/// The Share Extension enqueues URLs here; the app reads, removes and clears them.
/// Every change re-reads the stored queue first, so a URL the extension added is not overwritten.
public struct SharedRecipeAppGroupStore {
    private let defaults: UserDefaults

    /// Uses the given defaults, for example `UserDefaults(suiteName: sharedRecipeAppGroup)`.
    public init(defaults: UserDefaults) {
        self.defaults = defaults
    }

    /// Opens the App Group (or another suite). Nil when the suite cannot be opened.
    public init?(suiteName: String = sharedRecipeAppGroup) {
        guard let defaults = UserDefaults(suiteName: suiteName) else { return nil }
        self.defaults = defaults
    }

    public func load() -> SharedRecipeQueue {
        SharedRecipeQueue.decode(defaults.data(forKey: sharedRecipeQueueKey))
    }

    public func save(_ queue: SharedRecipeQueue) {
        guard let data = try? JSONEncoder().encode(queue) else { return }
        defaults.set(data, forKey: sharedRecipeQueueKey)
    }

    /// Adds the web URL found in the payload to the stored queue. Returns the URL, or nil if none.
    @discardableResult
    public func enqueue(payload: String) -> String? {
        var queue = load()
        guard let url = queue.enqueue(payload: payload) else { return nil }
        save(queue)
        return url
    }

    /// Removes and returns the oldest waiting URL, or nil when nothing is waiting.
    public func dequeue() -> String? {
        var queue = load()
        guard let url = queue.dequeue() else { return nil }
        save(queue)
        return url
    }

    /// Removes one waiting URL.
    public func remove(_ url: String) {
        var queue = load()
        queue.remove(url)
        save(queue)
    }

    /// Removes every waiting URL.
    public func clear() {
        defaults.removeObject(forKey: sharedRecipeQueueKey)
    }

    /// Moves URLs queued before the App Group was used (the app's own UserDefaults) into the shared
    /// queue, keeping their order ahead of anything already shared, then forgets the old copy.
    /// Returns the merged queue.
    @discardableResult
    public func adoptLegacyQueue(from legacy: UserDefaults, key: String = sharedRecipeQueueKey) -> SharedRecipeQueue {
        let old = SharedRecipeQueue.decode(legacy.data(forKey: key))
        guard !old.isEmpty else { return load() }
        var merged = old
        for url in load().urls { merged.enqueue(payload: url) }
        save(merged)
        legacy.removeObject(forKey: key)
        return merged
    }
}

/// C.5: shared recipe import is off by default; `-IngreShareImport YES` (UI tests) or the INGRE_SHARE_IMPORT condition turns it on.
public func shareImportEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreShareImport"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
