import XCTest
@testable import IngreCore

final class IconsTests: XCTestCase {
    func testEveryIconMapsToASymbol() {
        XCTAssertEqual(IngreIcon.allCases.count, 16)
        for icon in IngreIcon.allCases {
            XCTAssertFalse(icon.sfSymbol.isEmpty, icon.rawValue)
            XCTAssertTrue(icon.webExport.hasPrefix("IngreIcon"), icon.rawValue)
            let allowed = icon.sfSymbol.allSatisfy { $0.isLowercase || $0.isNumber || $0 == "." }
            XCTAssertTrue(allowed, icon.sfSymbol)
        }
        XCTAssertEqual(Set(IngreIcon.allCases.map(\.webExport)).count, IngreIcon.allCases.count)
    }

    func testKnownSymbols() {
        XCTAssertEqual(IngreIcon.search.sfSymbol, "magnifyingglass")
        XCTAssertEqual(IngreIcon.tapOff.sfSymbol, "checkmark.square")
        XCTAssertEqual(IngreIcon.portion.sfSymbol, IngreIcon.serves.sfSymbol)
    }

    func testIconsFlagIsOffByDefault() {
        XCTAssertFalse(iconsEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(iconsEnabled(arguments: ["Ingre", "-IngreIcons"]))
        XCTAssertFalse(iconsEnabled(arguments: ["Ingre", "-IngreIcons", "NO"]))
        XCTAssertTrue(iconsEnabled(arguments: ["Ingre", "-IngreIcons", "YES"]))
        XCTAssertTrue(iconsEnabled(arguments: [], compiledIn: true))
    }
}
