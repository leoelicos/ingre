import XCTest
@testable import IngreCore
#if canImport(FoundationNetworking)
// Linux (the swift test job) keeps URLRequest in FoundationNetworking.
import FoundationNetworking
#endif

/// D.9: the iOS app asks the server for its feature flags, keeps the last answer, and lets
/// each feature's own launch argument win over the server.
final class ServerFlagsClientTests: XCTestCase {
    private var suite = ""
    private var defaults: UserDefaults!

    override func setUp() {
        super.setUp()
        suite = "d9-server-flags-\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suite)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suite)
        super.tearDown()
    }

    private func client(_ transport: StubTransport) -> FeatureFlagsClient {
        FeatureFlagsClient(endpoint: URL(string: "https://example.test/graphql")!, transport: transport)
    }

    // MARK: parsing

    func testParsesTheFeatureFlagsList() {
        let answer = Data(#"{"data":{"featureFlags":["cookmode","planner"]}}"#.utf8)
        XCTAssertEqual(parseServerFlags(answer), ["cookmode", "planner"])
    }

    func testEmptyAndMalformedResponsesAreNoAnswer() {
        XCTAssertNil(parseServerFlags(Data()))
        XCTAssertNil(parseServerFlags(Data("{}".utf8)))
        XCTAssertNil(parseServerFlags(Data("[]".utf8)))
        XCTAssertNil(parseServerFlags(Data(#"{"data":{"featureFlags":[1,2]}}"#.utf8)))
        XCTAssertNil(parseServerFlags(Data(#"{"data":{"featureFlags":null}}"#.utf8)))
        XCTAssertNil(parseServerFlags(Data(#"{"errors":[{"message":"boom"}],"data":null}"#.utf8)))
    }

    // MARK: request

    func testPostsTheWebQueryToTheEndpoint() async {
        let transport = StubTransport(result: .success((Data(#"{"data":{"featureFlags":[]}}"#.utf8), 200)))
        _ = await client(transport).refresh(defaults: defaults)
        let request = transport.requests.first
        XCTAssertEqual(transport.requests.count, 1)
        XCTAssertEqual(request?.url?.absoluteString, "https://example.test/graphql")
        XCTAssertEqual(request?.httpMethod, "POST")
        XCTAssertEqual(request?.value(forHTTPHeaderField: "Content-Type"), "application/json")
        let body = (try? JSONSerialization.jsonObject(with: request?.httpBody ?? Data())) as? [String: Any]
        XCTAssertEqual(body?["query"] as? String, "query FeatureFlags { featureFlags }")
    }

    func testTheDefaultEndpointIsTheIngreGraphQLServer() {
        XCTAssertEqual(serverFlagsEndpoint.absoluteString, "https://ingre-backend.onrender.com/graphql")
    }

    // MARK: caching

    func testAGoodAnswerIsReturnedAndKept() async {
        let transport = StubTransport(result: .success((Data(#"{"data":{"featureFlags":["cookmode"]}}"#.utf8), 200)))
        let flags = await client(transport).refresh(defaults: defaults)
        XCTAssertEqual(flags, ["cookmode"])
        XCTAssertEqual(cachedServerFlags(defaults: defaults), ["cookmode"])
    }

    func testAnEmptyListFromTheServerReplacesTheKeptList() async {
        storeServerFlags(["cookmode"], defaults: defaults)
        let transport = StubTransport(result: .success((Data(#"{"data":{"featureFlags":[]}}"#.utf8), 200)))
        let flags = await client(transport).refresh(defaults: defaults)
        XCTAssertEqual(flags, [])
        XCTAssertEqual(cachedServerFlags(defaults: defaults), [])
    }

    func testNothingKeptYetIsNoAnswer() {
        XCTAssertNil(cachedServerFlags(defaults: defaults))
    }

    func testANetworkErrorFallsBackToTheKeptList() async {
        storeServerFlags(["planner"], defaults: defaults)
        let transport = StubTransport(result: .failure(URLError(.notConnectedToInternet)))
        let flags = await client(transport).refresh(defaults: defaults)
        XCTAssertEqual(flags, ["planner"])
        XCTAssertEqual(cachedServerFlags(defaults: defaults), ["planner"])
    }

    func testANon200AnswerFallsBackToTheKeptList() async {
        storeServerFlags(["planner"], defaults: defaults)
        let transport = StubTransport(result: .success((Data(#"{"data":{"featureFlags":["cookmode"]}}"#.utf8), 503)))
        let flags = await client(transport).refresh(defaults: defaults)
        XCTAssertEqual(flags, ["planner"])
        XCTAssertEqual(cachedServerFlags(defaults: defaults), ["planner"])
    }

    func testBadJSONFallsBackToTheKeptList() async {
        storeServerFlags(["planner"], defaults: defaults)
        let transport = StubTransport(result: .success((Data("<html>cold start</html>".utf8), 200)))
        let flags = await client(transport).refresh(defaults: defaults)
        XCTAssertEqual(flags, ["planner"])
        XCTAssertEqual(cachedServerFlags(defaults: defaults), ["planner"])
    }

    func testAFailureWithNothingKeptIsNoAnswer() async {
        let transport = StubTransport(result: .failure(URLError(.timedOut)))
        let flags = await client(transport).refresh(defaults: defaults)
        XCTAssertNil(flags)
    }

    // MARK: merging with launch arguments

    func testALaunchArgumentThatSaysYesWins() {
        XCTAssertTrue(
            featureEnabled(
                "-IngreCookMode",
                localEnabled: true,
                arguments: ["app", "-IngreCookMode", "YES"],
                serverFlags: []
            )
        )
    }

    func testALaunchArgumentThatSaysNoWinsOverTheServer() {
        XCTAssertFalse(
            featureEnabled(
                "-IngreBadges",
                localEnabled: false,
                arguments: ["app", "-IngreBadges", "NO"],
                serverFlags: ["nutrition"]
            )
        )
        XCTAssertFalse(
            featureEnabled(
                "-IngreBadges",
                localEnabled: false,
                arguments: ["app", "-IngreBadges"],
                serverFlags: ["nutrition"]
            )
        )
    }

    func testWithoutItsLaunchArgumentTheServerCanTurnAFeatureOn() {
        XCTAssertTrue(
            featureEnabled(
                "-IngreHaptics",
                localEnabled: false,
                arguments: ["app"],
                serverFlags: ["haptics"]
            )
        )
        XCTAssertTrue(
            featureEnabled(
                "-IngreHaptics",
                localEnabled: false,
                arguments: ["app"],
                serverFlags: ["Haptics"]
            )
        )
    }

    func testWithoutItsLaunchArgumentAndNotListedTheFeatureStaysOff() {
        XCTAssertFalse(
            featureEnabled(
                "-IngreHaptics",
                localEnabled: false,
                arguments: ["app"],
                serverFlags: ["planner"]
            )
        )
        XCTAssertFalse(featureEnabled("-IngreHaptics", localEnabled: false, arguments: ["app"], serverFlags: nil))
    }

    func testAnotherFeaturesLaunchArgumentDoesNotBlockTheServer() {
        XCTAssertTrue(
            featureEnabled(
                "-IngrePlanner",
                localEnabled: false,
                arguments: ["app", "-IngreHaptics", "YES"],
                serverFlags: ["planner"]
            )
        )
    }

    func testACompiledInFeatureStaysOn() {
        XCTAssertTrue(featureEnabled("-IngrePlanner", localEnabled: true, arguments: ["app"], serverFlags: []))
    }

    func testTheSharedDeviceListStillAddsFlags() {
        XCTAssertTrue(
            featureEnabled(
                "-IngrePlanner",
                localEnabled: false,
                arguments: ["app", "-IngreFlags", "planner"],
                serverFlags: nil
            )
        )
    }

    func testEveryIOSFeatureArgumentHasServerNames() {
        let arguments = iosFeatureServerNames.keys.sorted()
        XCTAssertEqual(arguments, [
            "-IngreAppearance", "-IngreBadges", "-IngreBarcode", "-IngreCookMode", "-IngreCookTimer",
            "-IngreExpiryAlerts", "-IngreHandoff", "-IngreHaptics", "-IngreIcons", "-IngreLocalStore",
            "-IngreOCR", "-IngreOnboarding", "-IngrePlanner", "-IngreShareImport", "-IngreSiri", "-IngreSplitView"
        ])
        for (argument, names) in iosFeatureServerNames {
            XCTAssertTrue(names.contains(String(argument.dropFirst("-Ingre".count)).lowercased()), argument)
        }
    }
}

private final class StubTransport: ServerFlagsTransport, @unchecked Sendable {
    enum Result { case success((Data, Int)); case failure(Error) }
    let result: Result
    private(set) var requests: [URLRequest] = []

    init(result: Result) { self.result = result }

    func send(_ request: URLRequest) async throws -> (Data, Int) {
        requests.append(request)
        switch result {
        case .success(let value): return value
        case .failure(let error): throw error
        }
    }
}
