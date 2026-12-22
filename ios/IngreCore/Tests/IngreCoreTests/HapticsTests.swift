import XCTest
@testable import IngreCore

/// C.16: haptic feedback on add and complete, checked against a recording stand-in for the device.
final class HapticsTests: XCTestCase {
    private final class RecordingFeedback: HapticFeedback {
        var impacts: [ImpactStrength] = []
        func impact(_ strength: ImpactStrength) { impacts.append(strength) }
    }

    func testHapticsAreOffByDefault() {
        XCTAssertFalse(hapticsEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(hapticsEnabled(arguments: ["Ingre", "-IngreHaptics"]))
        XCTAssertFalse(hapticsEnabled(arguments: ["Ingre", "-IngreHaptics", "NO"]))
        XCTAssertTrue(hapticsEnabled(arguments: ["Ingre", "-IngreHaptics", "YES"]))
        XCTAssertTrue(hapticsEnabled(arguments: [], compiledIn: true))
    }

    func testAddIsLightAndCompleteIsMedium() {
        XCTAssertEqual(impactStrength(for: .added), .light)
        XCTAssertEqual(impactStrength(for: .completed), .medium)
    }

    func testAddingTapsOnceWhenOn() {
        let device = RecordingFeedback()
        let player = HapticPlayer(enabled: true, feedback: device)
        player.play(.added)
        XCTAssertEqual(device.impacts, [.light])
    }

    func testCompletingTapsMediumWhenOn() {
        let device = RecordingFeedback()
        let player = HapticPlayer(enabled: true, feedback: device)
        player.play(.added)
        player.play(.completed)
        XCTAssertEqual(device.impacts, [.light, .medium])
    }

    func testNothingFiresWhenOff() {
        let device = RecordingFeedback()
        let player = HapticPlayer(enabled: false, feedback: device)
        player.play(.added)
        player.play(.completed)
        XCTAssertEqual(device.impacts, [])
    }
}
