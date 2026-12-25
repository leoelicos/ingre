import XCTest
@testable import IngreCore

/// C.16: ticking off a shopping-list line, and the completion tap that goes with it.
final class ShoppingTicksTests: XCTestCase {
    private final class RecordingFeedback: HapticFeedback {
        var impacts: [ImpactStrength] = []
        func impact(_ strength: ImpactStrength) { impacts.append(strength) }
    }

    private let flour = "flour|g"

    func testLinesStartUnchecked() {
        let ticks = ShoppingTicks()
        XCTAssertFalse(ticks.isChecked(flour))
    }

    func testTickingOnReturnsCompleted() {
        var ticks = ShoppingTicks()
        XCTAssertEqual(ticks.toggle(flour), .completed)
        XCTAssertTrue(ticks.isChecked(flour))
    }

    func testUntickingReturnsNothing() {
        var ticks = ShoppingTicks()
        ticks.toggle(flour)
        XCTAssertNil(ticks.toggle(flour))
        XCTAssertFalse(ticks.isChecked(flour))
    }

    func testLinesToggleIndependently() {
        var ticks = ShoppingTicks()
        ticks.toggle(flour)
        XCTAssertFalse(ticks.isChecked("milk|ml"))
        XCTAssertEqual(ticks.toggle("milk|ml"), .completed)
        XCTAssertTrue(ticks.isChecked(flour))
    }

    func testTickingOnPlaysTheCompletionTapWhenHapticsAreOn() {
        let device = RecordingFeedback()
        let player = HapticPlayer(enabled: true, feedback: device)
        var ticks = ShoppingTicks()
        ticks.toggle(flour, player: player)
        XCTAssertEqual(device.impacts, [.medium])
    }

    func testUntickingPlaysNothing() {
        let device = RecordingFeedback()
        let player = HapticPlayer(enabled: true, feedback: device)
        var ticks = ShoppingTicks()
        ticks.toggle(flour, player: player)
        ticks.toggle(flour, player: player)
        XCTAssertEqual(device.impacts, [.medium])
        ticks.toggle(flour, player: player)
        XCTAssertEqual(device.impacts, [.medium, .medium])
    }

    func testTickingOnPlaysNothingWhenHapticsAreOff() {
        let device = RecordingFeedback()
        let player = HapticPlayer(enabled: false, feedback: device)
        var ticks = ShoppingTicks()
        ticks.toggle(flour, player: player)
        XCTAssertTrue(ticks.isChecked(flour))
        XCTAssertEqual(device.impacts, [])
    }

    func testTicksForLinesNoLongerOnTheListAreDropped() {
        var ticks = ShoppingTicks()
        ticks.toggle(flour)
        ticks.toggle("milk|ml")
        ticks.keepOnly(["milk|ml", "egg|"])
        XCTAssertFalse(ticks.isChecked(flour))
        XCTAssertTrue(ticks.isChecked("milk|ml"))
    }

    func testVoiceOverSaysWhetherALineIsChecked() {
        XCTAssertEqual(shoppingTickValue(checked: true), "Checked")
        XCTAssertEqual(shoppingTickValue(checked: false), "Not checked")
        XCTAssertEqual(shoppingTickHint(checked: false), "Marks this item as bought")
        XCTAssertEqual(shoppingTickHint(checked: true), "Marks this item as not bought")
    }
}
