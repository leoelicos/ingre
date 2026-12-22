// C.7: barcode lookup. Validation, Open Food Facts client and confirmation; the camera scanner is in the app.
import Foundation
#if canImport(FoundationNetworking)
// Linux (the swift test job) keeps URLSession and URLRequest in FoundationNetworking.
import FoundationNetworking
#endif

/// A product found for a barcode.
public struct BarcodeProduct: Equatable, Sendable {
    public let barcode: String
    public let name: String
    public let brand: String?

    public init(barcode: String, name: String, brand: String?) {
        self.barcode = barcode
        self.name = name
        self.brand = brand
    }
}

public enum BarcodeLookupResult: Equatable, Sendable {
    case found(BarcodeProduct)
    case notFound
    case invalidBarcode
    case failed
}

/// EAN-8, UPC-A, EAN-13 or GTIN-14: 8, 12, 13 or 14 digits.
public func isValidBarcode(_ code: String) -> Bool {
    let trimmed = code.trimmingCharacters(in: .whitespacesAndNewlines)
    return [8, 12, 13, 14].contains(trimmed.count) && trimmed.allSatisfy { $0.isASCII && $0.isNumber }
}

public func openFoodFactsURL(barcode: String) -> URL? {
    let code = barcode.trimmingCharacters(in: .whitespacesAndNewlines)
    guard isValidBarcode(code) else { return nil }
    return URL(string: "https://world.openfoodfacts.org/api/v2/product/\(code).json?fields=product_name,brands")
}

/// Reads the product name (and brand) from an Open Food Facts v2 response. Nil if not found or unnamed.
public func parseOpenFoodFacts(_ data: Data) -> BarcodeProduct? {
    guard let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          (root["status"] as? NSNumber)?.intValue == 1,
          let product = root["product"] as? [String: Any],
          let name = (product["product_name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
          !name.isEmpty
    else { return nil }
    let brand = (product["brands"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
    return BarcodeProduct(barcode: "", name: name, brand: (brand?.isEmpty ?? true) ? nil : brand)
}

/// The network, so tests can stub it.
public protocol BarcodeFetcher: Sendable {
    func fetch(_ url: URL) async throws -> (Data, Int)
}

public struct URLSessionBarcodeFetcher: BarcodeFetcher {
    public init() {}

    public func fetch(_ url: URL) async throws -> (Data, Int) {
        var request = URLRequest(url: url)
        request.setValue("Ingre iOS - https://github.com/leoelicos/ingre", forHTTPHeaderField: "User-Agent")
        let (data, response) = try await URLSession.shared.data(for: request)
        return (data, (response as? HTTPURLResponse)?.statusCode ?? 0)
    }
}

public struct BarcodeLookupClient: Sendable {
    let fetcher: BarcodeFetcher

    public init(fetcher: BarcodeFetcher = URLSessionBarcodeFetcher()) {
        self.fetcher = fetcher
    }

    public func lookup(barcode: String) async -> BarcodeLookupResult {
        let code = barcode.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = openFoodFactsURL(barcode: code) else { return .invalidBarcode }
        guard let (data, status) = try? await fetcher.fetch(url) else { return .failed }
        if status == 404 { return .notFound }
        guard status == 200 else { return .failed }
        guard let product = parseOpenFoodFacts(data) else { return .notFound }
        return .found(BarcodeProduct(barcode: code, name: product.name, brand: product.brand))
    }
}

/// Adds the confirmed product name to the extras, unless it is already there (ignoring case).
public func barcodeConfirmedExtras(existing: [String], product: BarcodeProduct) -> [String] {
    if existing.contains(where: { $0.lowercased() == product.name.lowercased() }) { return existing }
    return existing + [product.name]
}

/// C.7: barcode lookup is off by default; `-IngreBarcode YES` (UI tests) or the INGRE_BARCODE condition turns it on.
public func barcodeEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreBarcode"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
