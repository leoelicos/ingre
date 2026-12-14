import XCTest
@testable import IngreCore

/// C.11: the same scaling math as the web serving scaler (client/src/utils/servings/scale.ts, A.8).
/// The cases below mirror the web unit tests one for one.
final class ScalerTests: XCTestCase {
    private func line(_ quantity: Double, _ measure: String, _ name: String = "thing", _ id: String = "butter") -> Line {
        Line(ingredientId: id, name: name, quantity: quantity, measure: measure)
    }

    func testTwoToFourServingsDoublesAQuantity() {
        XCTAssertEqual(scaleQuantity(250, from: 2, to: 4), 500)
        XCTAssertEqual(scaleQuantity(1.5, from: 2, to: 4), 3)
    }

    func testScalingDownAndToTheSameNumberOfServings() {
        XCTAssertEqual(scaleQuantity(500, from: 4, to: 2), 250)
        XCTAssertEqual(scaleQuantity(75, from: 2, to: 2), 75)
        XCTAssertEqual(scaleQuantity(100, from: 3, to: 1), 33.33, accuracy: 0.01)
    }

    func testFractionsAreKeptExact() {
        XCTAssertEqual(scaleQuantity(0.25, from: 1, to: 3), 0.75)
        XCTAssertEqual(scaleQuantity(0.5, from: 2, to: 1), 0.25)
        XCTAssertEqual(scaleQuantity(1.0 / 3.0, from: 1, to: 3), 1, accuracy: 1e-10)
    }

    func testBadServingsGiveTheQuantityUnchanged() {
        let bad: [(Double, Double)] = [(0, 4), (2, 0), (-2, 4), (2, -4), (.nan, 4), (2, .infinity)]
        for (from, to) in bad {
            XCTAssertEqual(scaleQuantity(10, from: from, to: to), 10)
        }
    }

    func testAQuantityThatIsNotARealNumberScalesToZero() {
        XCTAssertEqual(scaleQuantity(.nan, from: 2, to: 4), 0)
        XCTAssertEqual(scaleQuantity(-5, from: 2, to: 4), 0)
        XCTAssertEqual(scaleQuantity(.infinity, from: 2, to: 4), 0)
    }

    func testEveryLineScalesKeepsItsUnitAndDropsRemovedOnes() {
        let lines = [
            line(250, "g", "butter"),
            line(0.5, "tsp", "salt"),
            line(2, "clove", "garlic"),
            line(1, "cup", "flour"),
            line(0, "g", "gone"),
        ]
        XCTAssertEqual(scaledLines(lines, from: 2, to: 4), [
            line(500, "g", "butter"),
            line(1, "tsp", "salt"),
            line(4, "clove", "garlic"),
            line(2, "cup", "flour"),
        ])
    }

    func testScaledAmountsReadLikeTheWeb() {
        XCTAssertEqual(scaledAmountText(line(1.5, "tbsp")), "1½ tbsp")
        XCTAssertEqual(scaledAmountText(line(0.75, "tsp")), "¾ tsp")
        XCTAssertEqual(scaledAmountText(line(1.25, "cup")), "1¼ cups")
        XCTAssertEqual(scaledAmountText(line(37.5, "g")), "37.5 g")
        XCTAssertEqual(scaledAmountText(line(250, "ml")), "250 ml")
        XCTAssertEqual(scaledAmountText(line(1.5, "clove")), "1½ cloves")
    }
}
