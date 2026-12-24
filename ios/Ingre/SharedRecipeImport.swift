import Foundation
import IngreCore
import SwiftUI

/// C.5: keeps the queue of shared recipe URLs on this device.
enum SharedRecipeStore {
    static let key = "sharedRecipeQueue"

    static func load() -> SharedRecipeQueue {
        SharedRecipeQueue.decode(UserDefaults.standard.data(forKey: key))
    }

    static func save(_ queue: SharedRecipeQueue) {
        guard let data = try? JSONEncoder().encode(queue) else { return }
        UserDefaults.standard.set(data, forKey: key)
    }
}

/// C.5: shown only with the share import flag. Lists shared recipe URLs waiting to be imported.
/// Until a Share Extension exists, a URL can be pasted here by hand.
struct SharedRecipeSection: View {
    @State private var queue = SharedRecipeStore.load()
    @State private var input = ""
    @State private var message = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Shared recipes").font(.title2).accessibilityAddTraits(.isHeader)
            TextField("Paste a shared recipe link", text: $input)
                .accessibilityLabel("Paste a shared recipe link")
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .frame(minHeight: 44)
            Button("Add shared link") {
                if queue.enqueue(payload: input) != nil {
                    SharedRecipeStore.save(queue)
                    input = ""
                    message = ""
                } else {
                    message = "That is not a web link."
                }
            }
            .frame(minHeight: 44)
            if !message.isEmpty {
                Text(message)
            }
            if queue.isEmpty {
                Text("No shared recipes waiting.")
            }
            ForEach(queue.urls, id: \.self) { url in
                AdaptiveRow {
                    // C.14: a long link wraps instead of being cut off with an ellipsis.
                    Text(url)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer()
                    Button("Remove \(url)") {
                        queue.remove(url)
                        SharedRecipeStore.save(queue)
                    }
                    .frame(minHeight: 44)
                }
            }
        }
        .announcesStatusChanges(of: message)
        .onAppear { queue = SharedRecipeStore.load() }
    }
}
