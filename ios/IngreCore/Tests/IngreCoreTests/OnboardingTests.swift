import Foundation
import XCTest
@testable import IngreCore

/// C.19: a 3-step first-run flow with Skip, shown once, behind a flag. It asks for no permission.
final class OnboardingTests: XCTestCase {
    func testThereAreThreeSteps() {
        XCTAssertEqual(OnboardingStep.allCases.count, 3)
        XCTAssertEqual(OnboardingStep.allCases.map(\.title), ["Pick recipes", "Your shopping list", "Add extras"])
        XCTAssertTrue(OnboardingStep.allCases.allSatisfy { !$0.message.isEmpty })
    }

    func testNextWalksThroughAndFinishesOnTheLastStep() {
        var state = OnboardingState()
        XCTAssertEqual(state.step, .pick)
        XCTAssertEqual(state.progress, "Step 1 of 3")
        XCTAssertEqual(state.primaryLabel, "Next")
        XCTAssertFalse(state.finished)
        state.next()
        XCTAssertEqual(state.step, .list)
        XCTAssertEqual(state.progress, "Step 2 of 3")
        state.next()
        XCTAssertEqual(state.step, .extras)
        XCTAssertEqual(state.progress, "Step 3 of 3")
        XCTAssertEqual(state.primaryLabel, "Done")
        XCTAssertFalse(state.finished)
        state.next()
        XCTAssertTrue(state.finished)
    }

    func testBackStopsAtTheFirstStep() {
        var state = OnboardingState()
        state.back()
        XCTAssertEqual(state.step, .pick)
        XCTAssertFalse(state.canGoBack)
        state.next()
        XCTAssertTrue(state.canGoBack)
        state.back()
        XCTAssertEqual(state.step, .pick)
    }

    func testSkipFinishesFromAnyStep() {
        var first = OnboardingState()
        first.skip()
        XCTAssertTrue(first.finished)
        var middle = OnboardingState()
        middle.next()
        middle.skip()
        XCTAssertTrue(middle.finished)
    }

    func testNothingMovesAfterItFinished() {
        var state = OnboardingState()
        state.skip()
        state.next()
        state.back()
        XCTAssertTrue(state.finished)
        XCTAssertEqual(state.step, .pick)
    }

    func testTheFlagIsOffByDefaultAndTheFlowShowsOnce() {
        XCTAssertFalse(onboardingEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(onboardingEnabled(arguments: ["Ingre", "-IngreOnboarding", "NO"]))
        XCTAssertTrue(onboardingEnabled(arguments: ["Ingre", "-IngreOnboarding", "YES"]))
        XCTAssertTrue(onboardingEnabled(arguments: [], compiledIn: true))
        XCTAssertFalse(shouldShowOnboarding(enabled: false, seen: false, always: false))
        XCTAssertTrue(shouldShowOnboarding(enabled: true, seen: false, always: false))
        XCTAssertFalse(shouldShowOnboarding(enabled: true, seen: true, always: false))
        XCTAssertTrue(shouldShowOnboarding(enabled: true, seen: true, always: true))
        XCTAssertTrue(onboardingAlways(arguments: ["Ingre", "-IngreOnboardingAlways", "YES"]))
        XCTAssertFalse(onboardingAlways(arguments: ["Ingre"]))
    }

    func testSeenIsRememberedInAFile() {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("ingre-onboarding-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: directory) }
        let file = directory.appendingPathComponent("onboarding-done")
        XCTAssertFalse(onboardingSeen(at: file))
        XCTAssertTrue(markOnboardingSeen(at: file))
        XCTAssertTrue(onboardingSeen(at: file))
    }

    func testTheFlowAsksForNoPermission() {
        XCTAssertFalse(onboardingAsksForPermissions)
    }
}
