import Foundation
import IngreCore
import SwiftData

/// C.8: one saved snapshot in SwiftData, stored as JSON.
@Model
final class SavedSnapshot {
    var key: String
    var payload: Data
    var savedAt: Date

    init(key: String, payload: Data, savedAt: Date) {
        self.key = key
        self.payload = payload
        self.savedAt = savedAt
    }
}

/// C.8: reads and writes the list snapshot on the device. Works offline; nothing is sent anywhere.
enum LocalStore {
    static let key = "phone"

    static func container() -> ModelContainer? {
        try? ModelContainer(for: SavedSnapshot.self)
    }

    static func load() -> LocalSnapshot? {
        guard let container = container() else { return nil }
        let context = ModelContext(container)
        let key = key
        let descriptor = FetchDescriptor<SavedSnapshot>(predicate: #Predicate { $0.key == key })
        guard let saved = try? context.fetch(descriptor).first else { return nil }
        return LocalSnapshot.decode(saved.payload)
    }

    static func save(_ snapshot: LocalSnapshot) {
        guard let container = container(), let data = try? JSONEncoder().encode(snapshot) else { return }
        let context = ModelContext(container)
        let key = key
        let descriptor = FetchDescriptor<SavedSnapshot>(predicate: #Predicate { $0.key == key })
        if let saved = try? context.fetch(descriptor).first {
            saved.payload = data
            saved.savedAt = Date()
        } else {
            context.insert(SavedSnapshot(key: key, payload: data, savedAt: Date()))
        }
        try? context.save()
    }
}
