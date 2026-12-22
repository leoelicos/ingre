import Foundation
import XCTest
@testable import IngreCore

/// C.20: Handoff (NSUserActivity) for the recipe someone has open, behind a flag.
final class HandoffTests: XCTestCase {
    func testTheActivityDescribesTheRecipe() {
        let activity = recipeActivity(id: "spaghetti-bolognese", name: "Spaghetti bolognese")
        XCTAssertEqual(activity.activityType, "com.leoelicos.ingre.viewing-recipe")
        XCTAssertEqual(activity.title, "Spaghetti bolognese")
        XCTAssertEqual(activity.userInfo, ["recipeId": "spaghetti-bolognese"])
        XCTAssertTrue(activity.isEligibleForHandoff)
    }

    func testTheRecipeIdComesBackOutOfTheActivity() {
        XCTAssertEqual(recipeId(fromUserInfo: ["recipeId": "dahl"]), "dahl")
        XCTAssertNil(recipeId(fromUserInfo: nil))
        XCTAssertNil(recipeId(fromUserInfo: [:]))
        XCTAssertNil(recipeId(fromUserInfo: ["recipeId": ""]))
        XCTAssertNil(recipeId(fromUserInfo: ["recipeId": 3]))
    }

    func testTheCurrentRecipeFollowsOpeningAndClosing() {
        XCTAssertEqual(currentRecipeId(afterToggling: "a", nowOpen: true, current: nil), "a")
        XCTAssertEqual(currentRecipeId(afterToggling: "b", nowOpen: true, current: "a"), "b")
        XCTAssertNil(currentRecipeId(afterToggling: "b", nowOpen: false, current: "b"))
        XCTAssertEqual(currentRecipeId(afterToggling: "a", nowOpen: false, current: "b"), "b")
    }

    func testHandoffIsOffByDefault() {
        XCTAssertFalse(handoffEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(handoffEnabled(arguments: ["Ingre", "-IngreHandoff", "NO"]))
        XCTAssertTrue(handoffEnabled(arguments: ["Ingre", "-IngreHandoff", "YES"]))
        XCTAssertTrue(handoffEnabled(arguments: [], compiledIn: true))
    }

    /// iOS only hands off activity types the app lists in its Info.plist.
    func testTheActivityTypeIsListedInInfoPlist() throws {
        let file = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("Ingre/Info.plist")
        let data = try Data(contentsOf: file)
        let plist = try XCTUnwrap(PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any])
        XCTAssertEqual(plist["NSUserActivityTypes"] as? [String], [recipeActivityType])
    }
}
