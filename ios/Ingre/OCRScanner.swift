import CoreGraphics
import Foundation
import IngreCore
import UIKit
import PhotosUI
import SwiftUI
import Vision

/// C.6: on-device text recognition with Apple's Vision framework. Nothing leaves the device.
enum OCRScanner {
    static func recognizeLines(in image: CGImage) throws -> [String] {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = false
        try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
        return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    }
}

/// C.6: shown only with the OCR flag. Pick a photo from the library (no camera), read its text on the device,
/// then confirm or edit the suggested ingredients before they are added to Extra.
struct OCRScanSection: View {
    let catalogueNames: [String]
    @Binding var extras: [String]
    @State private var item: PhotosPickerItem?
    @State private var suggestions: [String] = []
    @State private var chosen: Set<String> = []
    @State private var status = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Scan a photo for ingredients").font(.title2).accessibilityAddTraits(.isHeader)
            Text("The photo is read on this device. Nothing is added until you confirm.")
            PhotosPicker(selection: $item, matching: .images) {
                Text("Choose a photo to scan")
            }
            .frame(minHeight: 44)
            if !status.isEmpty {
                Text(status)
            }
            ForEach(suggestions, id: \.self) { name in
                Toggle(name, isOn: Binding(
                    get: { chosen.contains(name) },
                    set: { on in if on { chosen.insert(name) } else { chosen.remove(name) } }
                ))
                .frame(minHeight: 44)
            }
            if !suggestions.isEmpty {
                Button("Add confirmed to Extra") {
                    extras = ocrConfirmedExtras(
                        existing: extras,
                        confirmed: suggestions.filter { chosen.contains($0) }
                    )
                    suggestions = []
                    chosen = []
                    status = ""
                }
                .frame(minHeight: 44)
            }
        }
        .announcesStatusChanges(of: status)
        .onChange(of: item) {
            guard let item else { return }
            Task { await scan(item) }
        }
    }

    private func scan(_ item: PhotosPickerItem) async {
        status = "Reading the photo…"
        suggestions = []
        chosen = []
        guard let data = try? await item.loadTransferable(type: Data.self),
              let image = UIImage(data: data)?.cgImage
        else {
            status = "Could not read that photo. You can type items in Extra instead."
            return
        }
        do {
            let found = ocrIngredientSuggestions(
                lines: try OCRScanner.recognizeLines(in: image),
                catalogueNames: catalogueNames
            )
            suggestions = found
            chosen = Set(found)
            status = found.isEmpty ? "No text found. You can type items in Extra instead." : "Please confirm."
        } catch {
            status = "Could not read that photo. You can type items in Extra instead."
        }
    }
}
