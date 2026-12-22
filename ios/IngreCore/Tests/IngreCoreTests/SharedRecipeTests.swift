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
}
