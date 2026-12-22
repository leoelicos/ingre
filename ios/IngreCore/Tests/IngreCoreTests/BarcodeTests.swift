import XCTest
@testable import IngreCore

/// A stub transport, so no network is used.
struct StubFetcher: BarcodeFetcher {
    let status: Int
    let body: String
    var fail = false
    func fetch(_ url: URL) async throws -> (Data, Int) {
        if fail { throw URLError(.notConnectedToInternet) }
        return (Data(body.utf8), status)
    }
}

/// C.7: barcode validation and the Open Food Facts lookup client.
final class BarcodeTests: XCTestCase {
    let found = #"{"status":1,"product":{"product_name":"Rolled Oats","brands":"Acme"}}"#

    func testValidBarcodes() {
        XCTAssertTrue(isValidBarcode("3017620422003"))
        XCTAssertTrue(isValidBarcode("96385074"))
        XCTAssertTrue(isValidBarcode(" 012345678905 "))
        XCTAssertFalse(isValidBarcode("123"))
        XCTAssertTrue(isValidBarcode("30176204220031"))
        XCTAssertFalse(isValidBarcode("301762042200315"))
        XCTAssertFalse(isValidBarcode("301762042200a"))
        XCTAssertFalse(isValidBarcode(""))
    }

    func testLookupURL() {
        XCTAssertEqual(
            openFoodFactsURL(barcode: "3017620422003")?.absoluteString,
            "https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields=product_name,brands"
        )
        XCTAssertNil(openFoodFactsURL(barcode: "abc"))
    }

    func testParsesProductName() {
        XCTAssertEqual(parseOpenFoodFacts(Data(found.utf8)), BarcodeProduct(barcode: "", name: "Rolled Oats", brand: "Acme"))
        let noBrand = #"{"status":1,"product":{"product_name":"Milk"}}"#
        XCTAssertEqual(parseOpenFoodFacts(Data(noBrand.utf8))?.name, "Milk")
        XCTAssertNil(parseOpenFoodFacts(Data(noBrand.utf8))?.brand)
        XCTAssertNil(parseOpenFoodFacts(Data(#"{"status":0}"#.utf8)))
        XCTAssertNil(parseOpenFoodFacts(Data(#"{"status":1,"product":{"product_name":"  "}}"#.utf8)))
        XCTAssertNil(parseOpenFoodFacts(Data("not json".utf8)))
    }

    func testLookupReturnsName() async {
        let client = BarcodeLookupClient(fetcher: StubFetcher(status: 200, body: found))
        let result = await client.lookup(barcode: " 3017620422003 ")
        XCTAssertEqual(result, .found(BarcodeProduct(barcode: "3017620422003", name: "Rolled Oats", brand: "Acme")))
    }

    func testLookupFailures() async {
        let invalid = await BarcodeLookupClient(fetcher: StubFetcher(status: 200, body: found)).lookup(barcode: "12")
        XCTAssertEqual(invalid, .invalidBarcode)
        let missing = await BarcodeLookupClient(fetcher: StubFetcher(status: 404, body: #"{"status":0}"#))
            .lookup(barcode: "3017620422003")
        XCTAssertEqual(missing, .notFound)
        let unknown = await BarcodeLookupClient(fetcher: StubFetcher(status: 200, body: #"{"status":0}"#))
            .lookup(barcode: "3017620422003")
        XCTAssertEqual(unknown, .notFound)
        let server = await BarcodeLookupClient(fetcher: StubFetcher(status: 503, body: "")).lookup(barcode: "3017620422003")
        XCTAssertEqual(server, .failed)
        let offline = await BarcodeLookupClient(fetcher: StubFetcher(status: 200, body: found, fail: true))
            .lookup(barcode: "3017620422003")
        XCTAssertEqual(offline, .failed)
    }

    func testConfirmAddsNameOnce() {
        let product = BarcodeProduct(barcode: "1", name: "Rolled Oats", brand: nil)
        XCTAssertEqual(barcodeConfirmedExtras(existing: [], product: product), ["Rolled Oats"])
        XCTAssertEqual(barcodeConfirmedExtras(existing: ["rolled oats"], product: product), ["rolled oats"])
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(barcodeEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(barcodeEnabled(arguments: ["Ingre", "-IngreBarcode"]))
        XCTAssertFalse(barcodeEnabled(arguments: ["Ingre", "-IngreBarcode", "NO"]))
        XCTAssertTrue(barcodeEnabled(arguments: ["Ingre", "-IngreBarcode", "YES"]))
        XCTAssertTrue(barcodeEnabled(arguments: [], compiledIn: true))
    }
}
