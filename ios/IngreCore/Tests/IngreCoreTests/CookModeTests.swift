import XCTest
@testable import IngreCore

/// C.2: cook mode steps forward and back, and never leaves the steps.
final class CookModeTests: XCTestCase {
    let steps = ["Chop the onion.", "Simmer.", "Serve."]

    func testStartsAtFirstStep() {
        let cook = CookMode(steps: steps)
        XCTAssertEqual(cook.index, 0)
        XCTAssertEqual(cook.currentStep, "Chop the onion.")
        XCTAssertEqual(cook.progress, "Step 1 of 3")
        XCTAssertFalse(cook.canGoBack)
        XCTAssertTrue(cook.canGoForward)
        XCTAssertFalse(cook.isEmpty)
    }

    func testNextAndBackStopAtTheEnds() {
        var cook = CookMode(steps: steps)
        cook.back()
        XCTAssertEqual(cook.index, 0)
        cook.next()
        cook.next()
        XCTAssertEqual(cook.currentStep, "Serve.")
        XCTAssertEqual(cook.progress, "Step 3 of 3")
        XCTAssertFalse(cook.canGoForward)
        cook.next()
        XCTAssertEqual(cook.index, 2)
        cook.back()
        XCTAssertEqual(cook.index, 1)
    }

    func testSwipeLeftGoesForwardSwipeRightGoesBack() {
        var cook = CookMode(steps: steps)
        cook.swipe(horizontal: -80, vertical: 5)
        XCTAssertEqual(cook.index, 1)
        cook.swipe(horizontal: 80, vertical: -5)
        XCTAssertEqual(cook.index, 0)
        // Short drags and mostly vertical drags do nothing.
        cook.swipe(horizontal: -20, vertical: 0)
        cook.swipe(horizontal: -80, vertical: 200)
        XCTAssertEqual(cook.index, 0)
    }

    func testNoSteps() {
        var cook = CookMode(steps: [])
        XCTAssertTrue(cook.isEmpty)
        XCTAssertNil(cook.currentStep)
        XCTAssertEqual(cook.progress, "")
        XCTAssertFalse(cook.canGoForward)
        cook.next()
        XCTAssertEqual(cook.index, 0)
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(cookModeEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(cookModeEnabled(arguments: ["Ingre", "-IngreCookMode"]))
        XCTAssertFalse(cookModeEnabled(arguments: ["Ingre", "-IngreCookMode", "NO"]))
        XCTAssertTrue(cookModeEnabled(arguments: ["Ingre", "-IngreCookMode", "YES"]))
        XCTAssertTrue(cookModeEnabled(arguments: ["Ingre", "-IngreCookMode", "1"]))
        XCTAssertTrue(cookModeEnabled(arguments: [], compiledIn: true))
    }
}
