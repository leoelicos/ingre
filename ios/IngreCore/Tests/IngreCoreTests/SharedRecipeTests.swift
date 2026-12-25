import XCTest
@testable import IngreCore

/// C.5: parsing shared payloads and the queue of shared recipe URLs.
final class SharedRecipeTests: XCTestCase {
    func testParsesURLPayload() {
        XCTAssertEqual(sharedRecipeURL(from: "https://example.com/dahl"), "https://example.com/dahl")
        XCTAssertEqual(sharedRecipeURL(from: "  http://example.com/soup\n"), "http://example.com/soup")
    }

    func testParsesURLInsideSharedText() {
        XCTAssertEqual(
            sharedRecipeURL(from: "Look at this recipe https://example.com/dahl so good"),
            "https://example.com/dahl"
        )
    }

    func testRejectsNonWebPayloads() {
        XCTAssertNil(sharedRecipeURL(from: ""))
        XCTAssertNil(sharedRecipeURL(from: "just some text"))
        XCTAssertNil(sharedRecipeURL(from: "ftp://example.com/file"))
        XCTAssertNil(sharedRecipeURL(from: "javascript:alert(1)"))
        XCTAssertNil(sharedRecipeURL(from: "https://"))
    }

    func testQueueAddsWithoutDuplicates() {
        var queue = SharedRecipeQueue()
        XCTAssertTrue(queue.isEmpty)
        queue.enqueue(payload: "https://example.com/a")
        queue.enqueue(payload: "See https://example.com/b")
        queue.enqueue(payload: "https://example.com/a")
        queue.enqueue(payload: "no url here")
        XCTAssertEqual(queue.urls, ["https://example.com/a", "https://example.com/b"])
        XCTAssertFalse(queue.isEmpty)
    }

    func testQueueRemovesAndRoundTrips() throws {
        var queue = SharedRecipeQueue(urls: ["https://example.com/a", "https://example.com/b"])
        queue.remove("https://example.com/a")
        XCTAssertEqual(queue.urls, ["https://example.com/b"])
        let data = try JSONEncoder().encode(queue)
        XCTAssertEqual(SharedRecipeQueue.decode(data), queue)
        XCTAssertEqual(SharedRecipeQueue.decode(nil), SharedRecipeQueue())
        XCTAssertEqual(SharedRecipeQueue.decode(Data("bad".utf8)), SharedRecipeQueue())
    }

    func testDecodedQueueDropsInvalidEntries() throws {
        let data = Data(#"{"urls":["https://example.com/a","nope","https://example.com/a"]}"#.utf8)
        XCTAssertEqual(SharedRecipeQueue.decode(data).urls, ["https://example.com/a"])
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(shareImportEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(shareImportEnabled(arguments: ["Ingre", "-IngreShareImport"]))
        XCTAssertFalse(shareImportEnabled(arguments: ["Ingre", "-IngreShareImport", "NO"]))
        XCTAssertTrue(shareImportEnabled(arguments: ["Ingre", "-IngreShareImport", "YES"]))
        XCTAssertTrue(shareImportEnabled(arguments: [], compiledIn: true))
    }

    func testQueueDequeuesOldestFirstAndHandlesEmpty() {
        var queue = SharedRecipeQueue(urls: ["https://example.com/a", "https://example.com/b"])
        XCTAssertEqual(queue.dequeue(), "https://example.com/a")
        XCTAssertEqual(queue.dequeue(), "https://example.com/b")
        XCTAssertNil(queue.dequeue())
        XCTAssertTrue(queue.isEmpty)
    }

    func testQueueClear() {
        var queue = SharedRecipeQueue(urls: ["https://example.com/a", "https://example.com/b"])
        queue.clear()
        XCTAssertTrue(queue.isEmpty)
        queue.clear()
        XCTAssertEqual(queue.urls, [])
    }

    func testQueueLimitDropsOldest() {
        var queue = SharedRecipeQueue()
        for index in 0..<(sharedRecipeQueueLimit + 3) {
            queue.enqueue(payload: "https://example.com/\(index)")
        }
        XCTAssertEqual(queue.urls.count, sharedRecipeQueueLimit)
        XCTAssertEqual(queue.urls.first, "https://example.com/3")
        XCTAssertEqual(queue.urls.last, "https://example.com/\(sharedRecipeQueueLimit + 2)")
        // A duplicate of a queued URL does not drop anything.
        queue.enqueue(payload: "https://example.com/5")
        XCTAssertEqual(queue.urls.count, sharedRecipeQueueLimit)
        XCTAssertEqual(queue.urls.first, "https://example.com/3")

        let oversized = (0..<(sharedRecipeQueueLimit + 2)).map { "https://example.com/\($0)" }
        let decoded = SharedRecipeQueue(urls: oversized)
        XCTAssertEqual(decoded.urls.count, sharedRecipeQueueLimit)
        XCTAssertEqual(decoded.urls.first, "https://example.com/2")
    }
}

/// C.5: the App Group queue shared between the Safari Share Extension and the app.
final class SharedRecipeAppGroupStoreTests: XCTestCase {
    private var suite = ""
    private var legacySuite = ""

    override func setUp() {
        super.setUp()
        suite = "test.sharedRecipe.\(UUID().uuidString)"
        legacySuite = "test.sharedRecipe.legacy.\(UUID().uuidString)"
    }

    override func tearDown() {
        UserDefaults(suiteName: suite)?.removePersistentDomain(forName: suite)
        UserDefaults(suiteName: legacySuite)?.removePersistentDomain(forName: legacySuite)
        super.tearDown()
    }

    private func store() throws -> SharedRecipeAppGroupStore {
        try XCTUnwrap(SharedRecipeAppGroupStore(suiteName: suite))
    }

    func testAppGroupMatchesEntitlements() {
        XCTAssertEqual(sharedRecipeAppGroup, "group.com.leoelicos.ingre")
        XCTAssertEqual(sharedRecipeAppGroup, listWidgetAppGroup)
        XCTAssertEqual(sharedRecipeQueueKey, "sharedRecipeQueue")
    }

    func testEmptyQueue() throws {
        let store = try store()
        XCTAssertTrue(store.load().isEmpty)
        XCTAssertNil(store.dequeue())
        store.clear()
        XCTAssertEqual(store.load(), SharedRecipeQueue())
    }

    func testEnqueueIsVisibleToAnotherReaderOfTheSameSuite() throws {
        let extensionSide = try store()
        XCTAssertEqual(extensionSide.enqueue(payload: "Shared from Safari https://example.com/dahl"), "https://example.com/dahl")
        extensionSide.enqueue(payload: "http://example.com/soup")
        let appSide = try store()
        XCTAssertEqual(appSide.load().urls, ["https://example.com/dahl", "http://example.com/soup"])
    }

    func testEnqueueDeduplicates() throws {
        let store = try store()
        store.enqueue(payload: "https://example.com/a")
        store.enqueue(payload: "https://example.com/a")
        store.enqueue(payload: "Look: https://example.com/a")
        XCTAssertEqual(store.load().urls, ["https://example.com/a"])
    }

    func testEnqueueRejectsNonWebURLs() throws {
        let store = try store()
        XCTAssertNil(store.enqueue(payload: "ftp://example.com/file"))
        XCTAssertNil(store.enqueue(payload: "file:///etc/passwd"))
        XCTAssertNil(store.enqueue(payload: "javascript:alert(1)"))
        XCTAssertNil(store.enqueue(payload: "ingre://recipe/1"))
        XCTAssertNil(store.enqueue(payload: "no link"))
        XCTAssertTrue(store.load().isEmpty)
    }

    func testDequeueRemovesOldestAndPersists() throws {
        let store = try store()
        store.enqueue(payload: "https://example.com/a")
        store.enqueue(payload: "https://example.com/b")
        XCTAssertEqual(store.dequeue(), "https://example.com/a")
        XCTAssertEqual(try self.store().load().urls, ["https://example.com/b"])
        XCTAssertEqual(store.dequeue(), "https://example.com/b")
        XCTAssertNil(store.dequeue())
        XCTAssertTrue(store.load().isEmpty)
    }

    func testRemoveAndClear() throws {
        let store = try store()
        store.enqueue(payload: "https://example.com/a")
        store.enqueue(payload: "https://example.com/b")
        store.remove("https://example.com/a")
        XCTAssertEqual(store.load().urls, ["https://example.com/b"])
        store.clear()
        XCTAssertTrue(try self.store().load().isEmpty)
    }

    func testStoredQueueIsCapped() throws {
        let store = try store()
        for index in 0..<(sharedRecipeQueueLimit + 1) {
            store.enqueue(payload: "https://example.com/\(index)")
        }
        XCTAssertEqual(store.load().urls.count, sharedRecipeQueueLimit)
        XCTAssertEqual(store.load().urls.first, "https://example.com/1")
    }

    func testUnreadableStoredDataGivesEmptyQueue() throws {
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defaults.set(Data("not json".utf8), forKey: sharedRecipeQueueKey)
        XCTAssertTrue(try store().load().isEmpty)
    }

    func testAdoptsLegacyQueueFromAppDefaults() throws {
        let store = try store()
        let legacy = try XCTUnwrap(UserDefaults(suiteName: legacySuite))
        var old = SharedRecipeQueue()
        old.enqueue(payload: "https://example.com/old")
        old.enqueue(payload: "https://example.com/both")
        legacy.set(try JSONEncoder().encode(old), forKey: sharedRecipeQueueKey)
        store.enqueue(payload: "https://example.com/both")
        store.enqueue(payload: "https://example.com/new")

        let merged = store.adoptLegacyQueue(from: legacy)
        XCTAssertEqual(merged.urls, ["https://example.com/old", "https://example.com/both", "https://example.com/new"])
        XCTAssertEqual(store.load(), merged)
        XCTAssertNil(legacy.data(forKey: sharedRecipeQueueKey))

        // Nothing left to adopt: the shared queue is unchanged.
        XCTAssertEqual(store.adoptLegacyQueue(from: legacy), merged)
    }
}
