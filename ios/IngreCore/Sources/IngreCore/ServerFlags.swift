import Foundation
#if canImport(FoundationNetworking)
// Linux (the swift test job) keeps URLSession and URLRequest in FoundationNetworking.
import FoundationNetworking
#endif

/// D.9: the iOS side of the server feature flags. The server side is B.15 (#361):
/// the query featureFlags returns the names that are on. The request matches the web query,
/// the answer is read the same way, and server flags only add to the flags the device turned
/// on itself. If the server gives no usable answer, the device flags are used unchanged.
/// The app asks at launch (`FeatureFlagsClient`) and uses the last answer it kept.

public let serverFlagsQuery = "query FeatureFlags { featureFlags }"

/// The GraphQL endpoint the web app uses (`graphqlEndpoint`), see docs/LAUNCH_RUNBOOK.md.
public let serverFlagsEndpoint = URL(string: "https://ingre-backend.onrender.com/graphql")!

/// Where the last server answer is kept between launches, like `ingre.serverFlags` on the web.
public let serverFlagsDefaultsKey = "ingre.serverFlags"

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

/// The server flag names that turn on each iOS feature, keyed by the feature's launch argument.
/// Each feature answers to its own name (for example `haptics` for `-IngreHaptics`), plus the
/// web flag for the same feature where the web has one.
public let iosFeatureServerNames: [String: [String]] = [
    "-IngreAppearance": ["appearance"],
    "-IngreBadges": ["badges", "nutrition"],
    "-IngreBarcode": ["barcode"],
    "-IngreCookMode": ["cookmode"],
    "-IngreCookTimer": ["cooktimer"],
    "-IngreExpiryAlerts": ["expiryalerts", "expiry"],
    "-IngreHandoff": ["handoff"],
    "-IngreHaptics": ["haptics"],
    "-IngreIcons": ["icons"],
    "-IngreLocalStore": ["localstore"],
    "-IngreOCR": ["ocr", "photoscan"],
    "-IngreOnboarding": ["onboarding"],
    "-IngrePlanner": ["planner"],
    "-IngreShareImport": ["shareimport", "recipeimport"],
    "-IngreSiri": ["siri"],
    "-IngreSplitView": ["splitview"]
]

/// Whether an iOS feature is on once the server flags are taken into account.
///
/// `localEnabled` is what the feature's own check says (`badgesEnabled`, `hapticsEnabled`, ...).
/// When the feature's launch argument is present, that check decides alone, so UI tests and dev
/// launches behave exactly as before, including an explicit `NO`. Otherwise a compiled-in
/// feature stays on, and the server flags (or the shared `-IngreFlags` list) can turn it on.
public func featureEnabled(
    launchArgument: String,
    serverNames: [String],
    localEnabled: Bool,
    arguments: [String],
    serverFlags: [String]?
) -> Bool {
    if arguments.contains(launchArgument) { return localEnabled }
    if localEnabled { return true }
    let listed = Set(((serverFlags ?? []) + deviceFlags(arguments: arguments)).map { $0.lowercased() })
    return serverNames.contains { listed.contains($0.lowercased()) }
}

/// `featureEnabled` for the feature with this launch argument, using `iosFeatureServerNames`.
public func featureEnabled(
    _ launchArgument: String,
    localEnabled: Bool,
    arguments: [String],
    serverFlags: [String]?
) -> Bool {
    featureEnabled(
        launchArgument: launchArgument,
        serverNames: iosFeatureServerNames[launchArgument] ?? [],
        localEnabled: localEnabled,
        arguments: arguments,
        serverFlags: serverFlags
    )
}

/// The last server answer kept on the device, or nil when none was kept.
public func cachedServerFlags(defaults: UserDefaults = .standard) -> [String]? {
    defaults.stringArray(forKey: serverFlagsDefaultsKey)
}

/// Keeps a server answer for the next launch.
public func storeServerFlags(_ flags: [String], defaults: UserDefaults = .standard) {
    defaults.set(flags, forKey: serverFlagsDefaultsKey)
}

/// The network, so tests can stub it.
public protocol ServerFlagsTransport: Sendable {
    func send(_ request: URLRequest) async throws -> (Data, Int)
}

public struct URLSessionServerFlagsTransport: ServerFlagsTransport {
    public init() {}

    public func send(_ request: URLRequest) async throws -> (Data, Int) {
        let (data, response) = try await URLSession.shared.data(for: request)
        return (data, (response as? HTTPURLResponse)?.statusCode ?? 0)
    }
}

/// Asks the server which flags are on and keeps the answer, as `useServerFlags` does on the web.
/// Never throws: offline, a non-200 answer or bad JSON leaves the kept list as it was.
public struct FeatureFlagsClient: Sendable {
    public let endpoint: URL
    let transport: ServerFlagsTransport

    public init(
        endpoint: URL = serverFlagsEndpoint,
        transport: ServerFlagsTransport = URLSessionServerFlagsTransport()
    ) {
        self.endpoint = endpoint
        self.transport = transport
    }

    public func request() -> URLRequest {
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.timeoutInterval = 15
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = serverFlagsBody()
        return request
    }

    /// The flags to use: the server's answer when it is usable (and then kept), otherwise the kept list.
    @discardableResult
    public func refresh(defaults: UserDefaults = .standard) async -> [String]? {
        guard
            let (data, status) = try? await transport.send(request()),
            status == 200,
            let flags = parseServerFlags(data)
        else { return cachedServerFlags(defaults: defaults) }
        storeServerFlags(flags, defaults: defaults)
        return flags
    }
}
