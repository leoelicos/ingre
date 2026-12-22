import Foundation
import XCTest
@testable import IngreCore

/// C.15: following the system theme, an optional override, and the colour assets (same values as
/// the web tokens in client/src/styles/theme.css).
final class AppearanceTests: XCTestCase {
    func testTheOverrideIsOffByDefault() {
        XCTAssertFalse(appearanceOverrideEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(appearanceOverrideEnabled(arguments: ["Ingre", "-IngreAppearance"]))
        XCTAssertFalse(appearanceOverrideEnabled(arguments: ["Ingre", "-IngreAppearance", "NO"]))
        XCTAssertTrue(appearanceOverrideEnabled(arguments: ["Ingre", "-IngreAppearance", "YES"]))
        XCTAssertTrue(appearanceOverrideEnabled(arguments: [], compiledIn: true))
    }

    func testTheChoicesStartOnSystemAndHaveLabels() {
        XCTAssertEqual(AppearanceChoice.allCases, [.system, .light, .dark])
        XCTAssertEqual(AppearanceChoice.allCases.map(\.label), ["System", "Light", "Dark"])
        XCTAssertEqual(AppearanceChoice.initial, .system)
        XCTAssertNil(AppearanceChoice.system.forcedScheme)
        XCTAssertEqual(AppearanceChoice.light.forcedScheme, .light)
        XCTAssertEqual(AppearanceChoice.dark.forcedScheme, .dark)
    }

    /// name -> (light, dark), the web palette: --color-bg, --color-surface, --color-text, ...
    private let expected: [String: (String, String)] = [
        "AppBackground": ("FFF8F0", "141815"),
        "AppSurface": ("FFFFFF", "202622"),
        "AppText": ("2B2B2B", "F2EDE7"),
        "AppTextSecondary": ("6B6460", "BDB5AE"),
        "AppPrimary": ("2F7D4F", "74C995"),
        "AppAccent": ("E8553D", "FF8A73"),
    ]

    private func hexes(_ name: String) throws -> (String, String) {
        let file = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("Ingre/Assets.xcassets/\(name).colorset/Contents.json")
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        let rows = try XCTUnwrap(json["colors"] as? [[String: Any]])
        func hex(_ row: [String: Any]) throws -> String {
            let color = try XCTUnwrap(row["color"] as? [String: Any])
            let c = try XCTUnwrap(color["components"] as? [String: String])
            return ["red", "green", "blue"].map { String((c[$0] ?? "").dropFirst(2)) }.joined().uppercased()
        }
        let dark = try XCTUnwrap(rows.first { $0["appearances"] != nil })
        let light = try XCTUnwrap(rows.first { $0["appearances"] == nil })
        return (try hex(light), try hex(dark))
    }

    func testEachColourAssetHasALightAndADarkValueFromTheWebPalette() throws {
        for (name, values) in expected {
            let found = try hexes(name)
            XCTAssertEqual(found.0, values.0, "\(name) light")
            XCTAssertEqual(found.1, values.1, "\(name) dark")
        }
    }
}
