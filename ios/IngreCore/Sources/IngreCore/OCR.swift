// C.6: on-device OCR. Turning recognised text lines into ingredient suggestions; the Vision call is in the app.
import Foundation

private let ocrUnits: Set<String> = [
    "g", "kg", "mg", "ml", "l", "tsp", "tbsp", "cup", "cups", "oz", "lb", "x",
    "clove", "cloves", "pinch", "can", "tin", "bunch",
]

/// Removes amounts, units and trailing notes from one recognised line.
func ocrCleanLine(_ line: String) -> String {
    var text = line.lowercased()
    if let comma = text.firstIndex(of: ",") { text = String(text[..<comma]) }
    let words = text.split(whereSeparator: { $0.isWhitespace }).map(String.init).filter { word in
        let bare = word.trimmingCharacters(in: CharacterSet(charactersIn: "()."))
        if bare.isEmpty { return false }
        if bare.allSatisfy({ $0.isNumber || $0 == "/" || $0 == "." || $0 == "-" }) { return false }
        if ocrUnits.contains(bare) { return false }
        // Amounts stuck to a unit, like "500g" or "2x".
        if let last = bare.last, bare.dropLast().allSatisfy({ $0.isNumber || $0 == "." }),
           bare.dropLast().isEmpty == false, ["g", "x"].contains(String(last)) {
            return false
        }
        if bare.hasSuffix("kg") || bare.hasSuffix("ml"), bare.dropLast(2).allSatisfy({ $0.isNumber }) {
            return false
        }
        return true
    }
    return words.joined(separator: " ").trimmingCharacters(in: CharacterSet(charactersIn: " .:-"))
}

/// Ingredient suggestions from recognised text. A line that contains a catalogue name becomes that name;
/// any other line is kept as cleaned text. Duplicates are dropped, order is kept.
public func ocrIngredientSuggestions(lines: [String], catalogueNames: [String]) -> [String] {
    let names = catalogueNames.map { $0.lowercased() }.sorted { $0.count > $1.count }
    var result: [String] = []
    for line in lines {
        let cleaned = ocrCleanLine(line)
        guard !cleaned.isEmpty else { continue }
        let padded = " \(cleaned) "
        let match = names.first { padded.contains(" \($0) ") || padded.contains(" \($0)s ") }
        let suggestion = match ?? cleaned
        if !result.contains(suggestion) { result.append(suggestion) }
    }
    return result
}

/// Adds the confirmed suggestions to the extras, skipping blanks and names already there (ignoring case).
public func ocrConfirmedExtras(existing: [String], confirmed: [String]) -> [String] {
    var result = existing
    for name in confirmed {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { continue }
        if !result.contains(where: { $0.lowercased() == clean.lowercased() }) { result.append(clean) }
    }
    return result
}

/// C.6: photo text scanning is off by default; `-IngreOCR YES` (UI tests) or the INGRE_OCR condition turns it on.
public func ocrEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreOCR"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
