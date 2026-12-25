import Foundation
import IngreCore
import SwiftUI

/// C.5: keeps the queue of shared recipe URLs in the App Group, where the Safari Share Extension adds to it.
/// Falls back to the app's own UserDefaults only if the App Group cannot be opened.
enum SharedRecipeStore {
    static let key = sharedRecipeQueueKey

    private static var shared: SharedRecipeAppGroupStore? {
        SharedRecipeAppGroupStore(suiteName: sharedRecipeAppGroup)
    }

    static func load() -> SharedRecipeQueue {
        guard let shared else {
            return SharedRecipeQueue.decode(UserDefaults.standard.data(forKey: key))
        }
        // Links pasted before the queue moved to the App Group are carried over once.
        return shared.adoptLegacyQueue(from: .standard, key: key)
    }

    static func save(_ queue: SharedRecipeQueue) {
        if let shared {
            shared.save(queue)
        } else if let data = try? JSONEncoder().encode(queue) {
            UserDefaults.standard.set(data, forKey: key)
        }
    }
}

/// C.5: shown only with the share import flag. Lists shared recipe URLs waiting to be imported,
/// including links shared from Safari with the Share Extension. A URL can also be pasted here by hand.
struct SharedRecipeSection: View {
    @Environment(\.scenePhase) private var scenePhase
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
                // Re-read first so a link the Share Extension added meanwhile is kept.
                var latest = SharedRecipeStore.load()
                if latest.enqueue(payload: input) != nil {
                    SharedRecipeStore.save(latest)
                    queue = latest
                    input = ""
                    message = ""
                } else {
                    queue = latest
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
                        var latest = SharedRecipeStore.load()
                        latest.remove(url)
                        SharedRecipeStore.save(latest)
                        queue = latest
                    }
                    .frame(minHeight: 44)
                }
            }
            if !queue.isEmpty {
                Button("Clear shared recipes") {
                    SharedRecipeStore.save(SharedRecipeQueue())
                    queue = SharedRecipeQueue()
                }
                .frame(minHeight: 44)
            }
        }
        .announcesStatusChanges(of: message)
        .onAppear { queue = SharedRecipeStore.load() }
        // Coming back from Safari after sharing a link picks up what the Share Extension saved.
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { queue = SharedRecipeStore.load() }
        }
    }
}
