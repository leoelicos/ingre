import Foundation
import XCTest
@testable import IngreCore

/// C.1: iPad split view. Off by default behind `-IngreSplitView YES`; on a regular width
/// (iPad, full screen) it shows a sidebar and a detail pane, and on a compact width (iPhone,
/// iPad Slide Over) it keeps the single phone page.
final class SplitViewTests: XCTestCase {
    func testTheSplitViewIsOffByDefault() {
        XCTAssertFalse(splitViewEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(splitViewEnabled(arguments: ["Ingre", "-IngreSplitView"]))
        XCTAssertFalse(splitViewEnabled(arguments: ["Ingre", "-IngreSplitView", "NO"]))
        XCTAssertTrue(splitViewEnabled(arguments: ["Ingre", "-IngreSplitView", "YES"]))
        XCTAssertTrue(splitViewEnabled(arguments: ["Ingre", "-IngreSplitView", "1"]))
        XCTAssertTrue(splitViewEnabled(arguments: [], compiledIn: true))
    }

    func testTheSidebarShowsOnlyWhenOnAndTheWidthIsRegular() {
        XCTAssertEqual(splitLayout(enabled: false, regularWidth: false), .stack)
        XCTAssertEqual(splitLayout(enabled: false, regularWidth: true), .stack)
        XCTAssertEqual(splitLayout(enabled: true, regularWidth: false), .stack)
        XCTAssertEqual(splitLayout(enabled: true, regularWidth: true), .split)
    }

    func testTheSidebarListsTheSameSectionsInTheSameOrderAsThePhonePage() {
        XCTAssertEqual(splitSidebarSections(), phoneSections())
        XCTAssertEqual(splitSidebarSections().map(\.rawValue), ["Explore", "Ingredients", "Recipes", "Extra"])
    }

    func testTheDetailStartsOnExploreAndFollowsTheSelection() {
        var state = SplitViewState()
        XCTAssertEqual(state.detail, .explore)
        state = selectSplitSection(state, .recipes)
        XCTAssertEqual(state.selection, .recipes)
        XCTAssertEqual(state.detail, .recipes)
        state = selectSplitSection(state, nil)
        XCTAssertNil(state.selection)
        XCTAssertEqual(state.detail, .explore)
    }
}
