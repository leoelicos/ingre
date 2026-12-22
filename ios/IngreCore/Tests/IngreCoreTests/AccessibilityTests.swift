import XCTest
@testable import IngreCore

/// C.14: the words VoiceOver reads for controls whose visible text is not enough on its own.
final class AccessibilityTests: XCTestCase {
    func testThePortionsNumberIsReadWithItsUnit() {
        XCTAssertEqual(portionsLabel(1), "1 portion")
        XCTAssertEqual(portionsLabel(2), "2 portions")
        XCTAssertEqual(portionsLabel(12), "12 portions")
    }

    func testThePortionsButtonsSayWhatTheyDo() {
        XCTAssertEqual(portionsButtonHint(more: true, portions: 4), "Raises the portions to 5")
        XCTAssertEqual(portionsButtonHint(more: false, portions: 4), "Lowers the portions to 3")
        XCTAssertEqual(portionsButtonHint(more: false, portions: 1), "Already at the fewest, 1 portion")
        XCTAssertEqual(portionsButtonHint(more: true, portions: 12), "Already at the most, 12 portions")
    }
}
