import Foundation
import XCTest
@testable import IngreCore

/// C.15: the appearance override (System, Light, Dark) is saved between launches.
final class AppearancePersistenceTests: XCTestCase {
    private var suiteName = ""
    private var defaults: UserDefaults!

    override func setUp() {
        super.setUp()
        suiteName = "ingre.appearance.tests.\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suiteName)
        defaults.removePersistentDomain(forName: suiteName)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suiteName)
        defaults = nil
        super.tearDown()
    }

    func testNothingSavedMeansSystem() {
        XCTAssertEqual(AppearanceStore(defaults: defaults).load(), .system)
        XCTAssertEqual(AppearanceChoice.initial, .system)
    }

    func testEachChoiceIsSavedAndReadBack() {
        let store = AppearanceStore(defaults: defaults)
        for choice in AppearanceChoice.allCases {
            store.save(choice)
            XCTAssertEqual(store.load(), choice, "saved \(choice.rawValue)")
            // A new store on the same defaults is what the next launch sees.
            XCTAssertEqual(AppearanceStore(defaults: defaults).load(), choice, "relaunched \(choice.rawValue)")
        }
        XCTAssertEqual(defaults.string(forKey: appearanceDefaultsKey), AppearanceChoice.dark.rawValue)
    }

    func testResetGoesBackToSystem() {
        let store = AppearanceStore(defaults: defaults)
        store.save(.dark)
        store.reset()
        XCTAssertEqual(store.load(), .system)
        XCTAssertNil(defaults.object(forKey: appearanceDefaultsKey))
    }

    func testAnUnknownSavedValueFallsBackToSystem() {
        defaults.set("sepia", forKey: appearanceDefaultsKey)
        XCTAssertEqual(AppearanceStore(defaults: defaults).load(), .system)
        defaults.set(42, forKey: appearanceDefaultsKey)
        XCTAssertEqual(AppearanceStore(defaults: defaults).load(), .system)
    }

    func testALaunchArgumentWinsOverTheSavedChoice() {
        let store = AppearanceStore(defaults: defaults)
        store.save(.light)
        XCTAssertEqual(store.load(arguments: ["Ingre", "-IngreAppearanceChoice", "dark"]), .dark)
        XCTAssertEqual(store.load(arguments: ["Ingre", "-IngreAppearanceChoice", "Dark"]), .dark)
        // The defaults key form, as `-ingre.appearance dark` on the command line.
        XCTAssertEqual(store.load(arguments: ["Ingre", "-\(appearanceDefaultsKey)", "system"]), .system)
        // The launch argument is not saved.
        XCTAssertEqual(store.load(), .light)
    }

    func testAMissingOrUnknownLaunchArgumentIsIgnored() {
        let store = AppearanceStore(defaults: defaults)
        store.save(.dark)
        XCTAssertEqual(store.load(arguments: ["Ingre", "-IngreAppearanceChoice"]), .dark)
        XCTAssertEqual(store.load(arguments: ["Ingre", "-IngreAppearanceChoice", "sepia"]), .dark)
        // The existing flag that shows the picker is not a choice.
        XCTAssertEqual(store.load(arguments: ["Ingre", "-IngreAppearance", "YES"]), .dark)
        XCTAssertNil(appearanceChoiceFromLaunchArguments(["Ingre", "-IngreAppearance", "YES"]))
    }

    func testTheSavedKeyIsStable() {
        XCTAssertEqual(appearanceDefaultsKey, "ingre.appearance")
    }
}
