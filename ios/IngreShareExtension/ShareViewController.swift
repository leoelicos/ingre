import Foundation
import IngreCore
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// C.5: Safari Share Extension. Takes the shared web URL (or text containing one), adds it to the
/// queue in the App Group, and lets the person finish. The app shows the queue under Shared recipes.
@objc(ShareViewController)
final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        Task { await presentShare() }
    }

    @MainActor
    private func presentShare() async {
        let payload = await loadPayload()
        let saved = payload.flatMap { save($0) }
        let host = UIHostingController(
            rootView: SharedLinkView(savedURL: saved, onDone: { [weak self] in self?.finish() })
        )
        addChild(host)
        host.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(host.view)
        NSLayoutConstraint.activate([
            host.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            host.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            host.view.topAnchor.constraint(equalTo: view.topAnchor),
            host.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
        host.didMove(toParent: self)
    }

    /// Adds the payload's web URL to the shared queue. Returns the URL, or nil if nothing was saved.
    private func save(_ payload: String) -> String? {
        SharedRecipeAppGroupStore(suiteName: sharedRecipeAppGroup)?.enqueue(payload: payload)
    }

    private func finish() {
        extensionContext?.completeRequest(returningItems: nil)
    }

    /// The first shared attachment that holds a web URL, or shared text containing one.
    private func loadPayload() async -> String? {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        var candidates: [String] = []
        for item in items {
            if let text = item.attributedContentText?.string { candidates.append(text) }
            for provider in item.attachments ?? [] {
                for type in [UTType.url, UTType.plainText] where provider.hasItemConformingToTypeIdentifier(type.identifier) {
                    guard let value = try? await provider.loadItem(forTypeIdentifier: type.identifier) else { continue }
                    if let url = value as? URL {
                        candidates.append(url.absoluteString)
                    } else if let url = value as? NSURL, let string = url.absoluteString {
                        candidates.append(string)
                    } else if let text = value as? String {
                        candidates.append(text)
                    } else if let text = value as? NSAttributedString {
                        candidates.append(text.string)
                    } else if let data = value as? Data, let text = String(data: data, encoding: .utf8) {
                        candidates.append(text)
                    }
                }
            }
        }
        return candidates.first { sharedRecipeURL(from: $0) != nil }
    }
}

/// C.5: confirms the saved link, or explains that nothing could be saved.
struct SharedLinkView: View {
    let savedURL: String?
    let onDone: () -> Void

    var body: some View {
        VStack(spacing: 16) {
            Text("INGRE").font(.headline).accessibilityAddTraits(.isHeader)
            if let savedURL {
                Text("Saved to shared recipes.")
                Text(savedURL)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                Text("Open INGRE to see it under Shared recipes.")
                    .font(.footnote)
            } else {
                Text("That is not a web link, so nothing was saved.")
                    .multilineTextAlignment(.center)
            }
            Button("Done", action: onDone)
                .buttonStyle(.borderedProminent)
                .frame(minHeight: 44)
        }
        .padding()
    }
}
