import Foundation

/// D.9: the iOS side of the server feature flags. The server side is B.15 (open PR #361):
/// the query featureFlags returns the names that are on. These are pure helpers: the request
/// matches the web query, the answer is read the same way, and server flags only add to the
/// flags the device turned on itself. If the server gives no usable answer, the device flags
/// are used unchanged. Nothing calls these yet.

public let serverFlagsQuery = "query FeatureFlags { featureFlags }"

/// The JSON body of the request for the server's flags.
public func serverFlagsBody() -> Data {
    (try? JSONSerialization.data(withJSONObject: ["query": serverFlagsQuery], options: [.sortedKeys])) ?? Data()
}

/// The flag names in the server's answer, or nil when there is no usable answer
/// (not JSON, an error, or no list of strings).
public func parseServerFlags(_ data: Data) -> [String]? {
    guard
        let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
        let payload = root["data"] as? [String: Any],
        let names = payload["featureFlags"] as? [String]
    else { return nil }
    return names
}

/// Whether a flag is on: the device turned it on, or the server lists it.
public func flagOn(_ name: String, deviceFlags: [String], serverFlags: [String]?) -> Bool {
    deviceFlags.contains(name) || (serverFlags?.contains(name) ?? false)
}

/// The flags named after -IngreFlags in the launch arguments, comma separated.
public func deviceFlags(arguments: [String]) -> [String] {
    guard let index = arguments.firstIndex(of: "-IngreFlags"), index + 1 < arguments.count else { return [] }
    return arguments[index + 1].split(separator: ",").map(String.init)
}
