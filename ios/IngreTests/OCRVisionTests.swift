import UIKit
import XCTest
@testable import Ingre

/// C.6: Vision reads the text of a fixture image.
final class OCRVisionTests: XCTestCase {
    func testVisionReadsFixtureImage() throws {
        let bundle = Bundle(for: OCRVisionTests.self)
        let url = try XCTUnwrap(bundle.url(forResource: "ocr-ingredients", withExtension: "png"))
        let image = try XCTUnwrap(UIImage(contentsOfFile: url.path)?.cgImage)
        let lines = try OCRScanner.recognizeLines(in: image).map { $0.lowercased() }
        let text = lines.joined(separator: " ")
        XCTAssertTrue(text.contains("eggs"), "got \(lines)")
        XCTAssertTrue(text.contains("butter"), "got \(lines)")
        XCTAssertTrue(text.contains("onion"), "got \(lines)")
        XCTAssertTrue(text.contains("garlic"), "got \(lines)")
    }
}
