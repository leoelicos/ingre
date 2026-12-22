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
        self.urls = seen
    }

    public var isEmpty: Bool { urls.isEmpty }

    /// Adds the web URL found in the payload, unless it is already queued. Returns the URL, or nil if none.
    @discardableResult
    public mutating func enqueue(payload: String) -> String? {
        guard let url = sharedRecipeURL(from: payload) else { return nil }
        if !urls.contains(url) { urls.append(url) }
        return url
    }

    public mutating func remove(_ url: String) {
        urls.removeAll { $0 == url }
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

/// C.5: shared recipe import is off by default; `-IngreShareImport YES` (UI tests) or the INGRE_SHARE_IMPORT condition turns it on.
public func shareImportEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreShareImport"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
