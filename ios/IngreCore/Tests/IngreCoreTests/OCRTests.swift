import XCTest
@testable import IngreCore

/// C.6: turning recognised text lines into ingredient suggestions to confirm.
final class OCRTests: XCTestCase {
    let catalogue = ["eggs", "butter", "onion", "garlic", "milk", "chicken thigh fillets"]

    func testLinesBecomeSuggestions() {
        let lines = ["2 eggs", "50 g butter", "1 onion, finely chopped", "Garlic cloves x3"]
        XCTAssertEqual(ocrIngredientSuggestions(lines: lines, catalogueNames: catalogue), ["eggs", "butter", "onion", "garlic"])
    }

    func testUnknownLinesAreKeptAsWritten() {
        let suggestions = ocrIngredientSuggestions(lines: ["1 tbsp gochujang", "  "], catalogueNames: catalogue)
        XCTAssertEqual(suggestions, ["gochujang"])
    }

    func testDuplicatesAndEmptyInput() {
        XCTAssertEqual(ocrIngredientSuggestions(lines: ["eggs", "EGGS", "3 eggs"], catalogueNames: catalogue), ["eggs"])
        XCTAssertEqual(ocrIngredientSuggestions(lines: [], catalogueNames: catalogue), [])
        XCTAssertEqual(ocrIngredientSuggestions(lines: ["200 ml"], catalogueNames: catalogue), [])
    }

    func testMultiWordCatalogueName() {
        XCTAssertEqual(
            ocrIngredientSuggestions(lines: ["500g chicken thigh fillets"], catalogueNames: catalogue),
            ["chicken thigh fillets"]
        )
    }

    func testConfirmingAddsOnlyNewNames() {
        XCTAssertEqual(ocrConfirmedExtras(existing: ["milk"], confirmed: ["Milk", "eggs", " ", "eggs"]), ["milk", "eggs"])
        XCTAssertEqual(ocrConfirmedExtras(existing: [], confirmed: []), [])
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(ocrEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(ocrEnabled(arguments: ["Ingre", "-IngreOCR"]))
        XCTAssertFalse(ocrEnabled(arguments: ["Ingre", "-IngreOCR", "NO"]))
        XCTAssertTrue(ocrEnabled(arguments: ["Ingre", "-IngreOCR", "YES"]))
        XCTAssertTrue(ocrEnabled(arguments: [], compiledIn: true))
    }
}
