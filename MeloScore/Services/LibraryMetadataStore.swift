import Foundation
import CoreData

/// Local-first identity and relationship store for MeloScore.
/// Large score files and PencilKit drawings remain ordinary files; Core Data
/// stores stable identifiers, ownership, relationships and relative paths.
@MainActor
final class LibraryMetadataStore {
    static let shared = LibraryMetadataStore()

    enum FolderDomain: String {
        case scores
        case setlists
    }

    enum AnnotationLayer: String {
        case personal
        case shared
        case practiceRoom
    }

    let context: NSManagedObjectContext
    let libraryID: String
    let databaseURL: URL
    private let fileManager = FileManager.default

    private init() {
        let appSupport = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let databaseDirectory = appSupport.appendingPathComponent("MeloScore", isDirectory: true)
        do {
            try fileManager.createDirectory(at: databaseDirectory, withIntermediateDirectories: true)
        } catch {
            print("Could not create MeloScore metadata directory: \(error)")
        }

        databaseURL = databaseDirectory.appendingPathComponent("MeloScore.sqlite")
        let model = Self.makeManagedObjectModel()
        model.versionIdentifiers = ["MeloScoreMetadataV1"]
        let coordinator = NSPersistentStoreCoordinator(managedObjectModel: model)
        do {
            try coordinator.addPersistentStore(
                ofType: NSSQLiteStoreType,
                configurationName: nil,
                at: databaseURL,
                options: [
                    NSMigratePersistentStoresAutomaticallyOption: true,
                    NSInferMappingModelAutomaticallyOption: true,
                    NSSQLitePragmasOption: ["journal_mode": "WAL"]
                ]
            )
        } catch {
            // Keep the file-based Library usable if a metadata database is damaged.
            // A diagnostic is printed; IDs created in this fallback are temporary.
            print("MeloScore Core Data store could not be opened: \(error)")
            do {
                try coordinator.addPersistentStore(
                    ofType: NSInMemoryStoreType,
                    configurationName: nil,
                    at: nil,
                    options: nil
                )
            } catch {
                fatalError("Could not initialise the MeloScore metadata store: \(error)")
            }
        }

        let managedContext = NSManagedObjectContext(concurrencyType: .mainQueueConcurrencyType)
        managedContext.persistentStoreCoordinator = coordinator
        managedContext.mergePolicy = NSMergeByPropertyObjectTrumpMergePolicy
        managedContext.undoManager = nil
        context = managedContext
        libraryID = Self.loadOrCreateLibraryID(in: managedContext)
    }

    // MARK: - Stable identities

    func ensureScoreID(for url: URL, scoreRootURL: URL) -> String {
        let normalizedURL = url.standardizedFileURL
        let relativePath = Self.relativePath(of: normalizedURL, under: scoreRootURL)
        let request = Self.fetchRequest(
            "ScoreRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND relativePath == %@", libraryID, relativePath)
        )

        if let existing = (try? context.fetch(request))?.first,
           let identifier = existing.value(forKey: "id") as? String,
           UUID(uuidString: identifier) != nil {
            existing.setValue(normalizedURL.lastPathComponent, forKey: "fileName")
            let folderID = ensureFolderID(for: normalizedURL.deletingLastPathComponent(), domain: .scores, rootURL: scoreRootURL)
            existing.setValue(folderID, forKey: "folderID")
            existing.setValue(Date(), forKey: "updatedAt")
            saveIfNeeded()
            return identifier
        }

        let identifier = UUID().uuidString
        let record = NSEntityDescription.insertNewObject(forEntityName: "ScoreRecord", into: context)
        record.setValue(identifier, forKey: "id")
        record.setValue(libraryID, forKey: "libraryID")
        record.setValue(normalizedURL.lastPathComponent, forKey: "fileName")
        record.setValue(relativePath, forKey: "relativePath")
        record.setValue(ensureFolderID(for: normalizedURL.deletingLastPathComponent(), domain: .scores, rootURL: scoreRootURL), forKey: "folderID")
        record.setValue(nil, forKey: "contentHash")
        record.setValue(Date(), forKey: "createdAt")
        record.setValue(Date(), forKey: "updatedAt")
        saveIfNeeded()
        return identifier
    }

    func scoreID(for url: URL, scoreRootURL: URL) -> String? {
        let relativePath = Self.relativePath(of: url.standardizedFileURL, under: scoreRootURL)
        let request = Self.fetchRequest(
            "ScoreRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND relativePath == %@", libraryID, relativePath)
        )
        return (try? context.fetch(request))?.first?.value(forKey: "id") as? String
    }

    @discardableResult
    func ensureFolderID(for url: URL, domain: FolderDomain, rootURL: URL) -> String {
        let normalizedURL = url.standardizedFileURL
        let root = rootURL.standardizedFileURL
        let relativePath = Self.relativePath(of: normalizedURL, under: root)
        let request = Self.fetchRequest(
            "FolderRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND domain == %@ AND relativePath == %@", libraryID, domain.rawValue, relativePath)
        )
        let record = ((try? context.fetch(request))?.first)
            ?? NSEntityDescription.insertNewObject(forEntityName: "FolderRecord", into: context)
        let identifier = (record.value(forKey: "id") as? String).flatMap { UUID(uuidString: $0) != nil ? $0 : nil }
            ?? UUID().uuidString

        record.setValue(identifier, forKey: "id")
        record.setValue(libraryID, forKey: "libraryID")
        record.setValue(domain.rawValue, forKey: "domain")
        record.setValue(relativePath.isEmpty ? root.lastPathComponent : normalizedURL.lastPathComponent, forKey: "name")
        record.setValue(relativePath, forKey: "relativePath")
        if record.value(forKey: "createdAt") == nil { record.setValue(Date(), forKey: "createdAt") }
        record.setValue(Date(), forKey: "updatedAt")

        if relativePath.isEmpty {
            record.setValue(nil, forKey: "parentFolderID")
        } else {
            let parentURL = normalizedURL.deletingLastPathComponent()
            let parentID = ensureFolderID(for: parentURL, domain: domain, rootURL: root)
            record.setValue(parentID, forKey: "parentFolderID")
        }
        saveIfNeeded()
        return identifier
    }

    func upsertSetlist(
        id: String,
        ownerLibraryID: String?,
        name: String,
        mode: SetlistMode,
        sourceSetlistID: String?,
        structureRevision: Int,
        url: URL,
        rootURL: URL
    ) {
        let normalizedURL = url.standardizedFileURL
        let request = Self.fetchRequest(
            "SetlistRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND id == %@", libraryID, id)
        )
        let record = ((try? context.fetch(request))?.first)
            ?? NSEntityDescription.insertNewObject(forEntityName: "SetlistRecord", into: context)
        let isNew = record.value(forKey: "createdAt") == nil
        record.setValue(id, forKey: "id")
        record.setValue(libraryID, forKey: "libraryID")
        record.setValue(ownerLibraryID, forKey: "ownerLibraryID")
        record.setValue(name, forKey: "name")
        record.setValue(mode.rawValue, forKey: "mode")
        record.setValue(sourceSetlistID, forKey: "sourceSetlistID")
        record.setValue(Int64(max(1, structureRevision)), forKey: "structureRevision")
        record.setValue(Self.relativePath(of: normalizedURL, under: rootURL), forKey: "relativePath")
        record.setValue(ensureFolderID(for: normalizedURL.deletingLastPathComponent(), domain: .setlists, rootURL: rootURL), forKey: "folderID")
        if isNew { record.setValue(Date(), forKey: "createdAt") }
        record.setValue(Date(), forKey: "updatedAt")
        saveIfNeeded()
    }

    func syncTracks(setlistID: String, trackIDs: [String], scoreIDs: [String], transpositions: [String: Int]) {
        let request = Self.fetchRequest("TrackRecord", predicate: NSPredicate(format: "libraryID == %@ AND setlistID == %@", libraryID, setlistID))
        let existing = (try? context.fetch(request)) ?? []
        let desiredIDs = Set(trackIDs)
        for record in existing {
            if let identifier = record.value(forKey: "id") as? String, !desiredIDs.contains(identifier) {
                context.delete(record)
            }
        }

        for (index, trackID) in trackIDs.enumerated() {
            let trackRequest = Self.fetchRequest(
                "TrackRecord",
                predicate: NSPredicate(format: "libraryID == %@ AND setlistID == %@ AND id == %@", libraryID, setlistID, trackID)
            )
            let record = ((try? context.fetch(trackRequest))?.first)
                ?? NSEntityDescription.insertNewObject(forEntityName: "TrackRecord", into: context)
            let isNew = record.value(forKey: "createdAt") == nil
            record.setValue(trackID, forKey: "id")
            record.setValue(libraryID, forKey: "libraryID")
            record.setValue(setlistID, forKey: "setlistID")
            record.setValue(scoreIDs.indices.contains(index) ? scoreIDs[index] : "", forKey: "scoreID")
            record.setValue(Int64(index), forKey: "position")
            record.setValue(Int64(transpositions[trackID] ?? 0), forKey: "transpositionSemitones")
            if isNew { record.setValue(Date(), forKey: "createdAt") }
            record.setValue(Date(), forKey: "updatedAt")
        }
        saveIfNeeded()
    }

    @discardableResult
    func ensureAnnotationID(
        scoreID: String?,
        setlistID: String?,
        trackID: String?,
        pageNumber: Int,
        layer: AnnotationLayer,
        fileURL: URL
    ) -> String {
        let identityPredicate: NSPredicate
        if let trackID, let setlistID {
            identityPredicate = NSPredicate(
                format: "setlistID == %@ AND trackID == %@ AND pageNumber == %d AND layer == %@",
                setlistID, trackID, pageNumber, layer.rawValue
            )
        } else if let trackID {
            identityPredicate = NSPredicate(
                format: "trackID == %@ AND pageNumber == %d AND layer == %@",
                trackID, pageNumber, layer.rawValue
            )
        } else if let scoreID {
            identityPredicate = NSPredicate(
                format: "scoreID == %@ AND trackID == nil AND setlistID == nil AND pageNumber == %d AND layer == %@",
                scoreID, pageNumber, layer.rawValue
            )
        } else {
            return UUID().uuidString
        }
        let predicate = NSCompoundPredicate(andPredicateWithSubpredicates: [
            NSPredicate(format: "libraryID == %@", libraryID),
            identityPredicate
        ])
        let request = Self.fetchRequest("AnnotationRecord", predicate: predicate)
        let record = ((try? context.fetch(request))?.first)
            ?? NSEntityDescription.insertNewObject(forEntityName: "AnnotationRecord", into: context)
        let isNew = record.value(forKey: "createdAt") == nil
        let identifier = (record.value(forKey: "id") as? String).flatMap { UUID(uuidString: $0) != nil ? $0 : nil }
            ?? UUID().uuidString
        let appSupport = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].standardizedFileURL
        record.setValue(identifier, forKey: "id")
        record.setValue(libraryID, forKey: "libraryID")
        record.setValue(scoreID, forKey: "scoreID")
        record.setValue(setlistID, forKey: "setlistID")
        record.setValue(trackID, forKey: "trackID")
        record.setValue(Int64(max(1, pageNumber)), forKey: "pageNumber")
        record.setValue(layer.rawValue, forKey: "layer")
        record.setValue(Self.relativePath(of: fileURL.standardizedFileURL, under: appSupport), forKey: "relativePath")
        if isNew { record.setValue(Date(), forKey: "createdAt") }
        record.setValue(Date(), forKey: "updatedAt")
        saveIfNeeded()
        return identifier
    }

    // MARK: - Reconciliation and path changes

    func reconcileScoreLibrary(rootURL: URL, supportedExtensions: Set<String>) {
        ensureFolderID(for: rootURL, domain: .scores, rootURL: rootURL)
        guard let enumerator = fileManager.enumerator(
            at: rootURL,
            includingPropertiesForKeys: [.isDirectoryKey, .isRegularFileKey],
            options: [.skipsHiddenFiles]
        ) else { return }

        for case let item as URL in enumerator {
            let values = try? item.resourceValues(forKeys: [.isDirectoryKey, .isRegularFileKey])
            if values?.isDirectory == true {
                ensureFolderID(for: item, domain: .scores, rootURL: rootURL)
            } else if values?.isRegularFile == true,
                      supportedExtensions.contains(item.pathExtension.lowercased()) {
                _ = ensureScoreID(for: item, scoreRootURL: rootURL)
            }
        }
    }

    func remapPaths(domain: FolderDomain, rootURL: URL, from oldURL: URL, to newURL: URL) {
        let oldRelative = Self.relativePath(of: oldURL.standardizedFileURL, under: rootURL.standardizedFileURL)
        let newRelative = Self.relativePath(of: newURL.standardizedFileURL, under: rootURL.standardizedFileURL)
        guard !oldRelative.isEmpty, !newRelative.isEmpty else { return }

        let folderRequest = Self.fetchRequest(
            "FolderRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND domain == %@", libraryID, domain.rawValue)
        )
        for record in (try? context.fetch(folderRequest)) ?? [] {
            guard let relative = record.value(forKey: "relativePath") as? String,
                  relative == oldRelative || relative.hasPrefix(oldRelative + "/") else { continue }
            let updated = newRelative + String(relative.dropFirst(oldRelative.count))
            record.setValue(updated, forKey: "relativePath")
            record.setValue(URL(fileURLWithPath: updated).lastPathComponent, forKey: "name")
            record.setValue(Date(), forKey: "updatedAt")
        }

        if domain == .scores {
            let scoreRequest = Self.fetchRequest("ScoreRecord", predicate: NSPredicate(format: "libraryID == %@", libraryID))
            for record in (try? context.fetch(scoreRequest)) ?? [] {
                guard let relative = record.value(forKey: "relativePath") as? String,
                      relative == oldRelative || relative.hasPrefix(oldRelative + "/") else { continue }
                let updated = newRelative + String(relative.dropFirst(oldRelative.count))
                record.setValue(updated, forKey: "relativePath")
                record.setValue(URL(fileURLWithPath: updated).lastPathComponent, forKey: "fileName")
                record.setValue(Date(), forKey: "updatedAt")
            }
        } else {
            let setlistRequest = Self.fetchRequest("SetlistRecord", predicate: NSPredicate(format: "libraryID == %@", libraryID))
            for record in (try? context.fetch(setlistRequest)) ?? [] {
                guard let relative = record.value(forKey: "relativePath") as? String,
                      relative == oldRelative || relative.hasPrefix(oldRelative + "/") else { continue }
                let updated = newRelative + String(relative.dropFirst(oldRelative.count))
                record.setValue(updated, forKey: "relativePath")
                record.setValue(Date(), forKey: "updatedAt")
            }
        }
        saveIfNeeded()
        refreshFolderRelationships(domain: domain, rootURL: rootURL)
        if domain == .scores {
            reconcileScoreLibrary(rootURL: rootURL, supportedExtensions: ["mscz", "mscx", "pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"])
        }
    }

    func deleteMetadata(domain: FolderDomain, rootURL: URL, at url: URL) {
        let relative = Self.relativePath(of: url.standardizedFileURL, under: rootURL.standardizedFileURL)
        guard !relative.isEmpty else { return }
        let folderRequest = Self.fetchRequest(
            "FolderRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND domain == %@ AND (relativePath == %@ OR relativePath BEGINSWITH %@)", libraryID, domain.rawValue, relative, relative + "/")
        )
        for record in (try? context.fetch(folderRequest)) ?? [] { context.delete(record) }

        if domain == .scores {
            let request = Self.fetchRequest("ScoreRecord", predicate: NSPredicate(format: "libraryID == %@ AND (relativePath == %@ OR relativePath BEGINSWITH %@)", libraryID, relative, relative + "/"))
            let deletedScoreIDs = ((try? context.fetch(request)) ?? []).compactMap { $0.value(forKey: "id") as? String }
            for record in (try? context.fetch(request)) ?? [] { context.delete(record) }
            if !deletedScoreIDs.isEmpty {
                let annotations = Self.fetchRequest("AnnotationRecord", predicate: NSPredicate(format: "libraryID == %@ AND scoreID IN %@", libraryID, deletedScoreIDs))
                for record in (try? context.fetch(annotations)) ?? [] { context.delete(record) }
            }
        } else {
            let request = Self.fetchRequest("SetlistRecord", predicate: NSPredicate(format: "libraryID == %@ AND (relativePath == %@ OR relativePath BEGINSWITH %@)", libraryID, relative, relative + "/"))
            let deletedSetlistIDs = ((try? context.fetch(request)) ?? []).compactMap { $0.value(forKey: "id") as? String }
            for record in (try? context.fetch(request)) ?? [] { context.delete(record) }
            if !deletedSetlistIDs.isEmpty {
                let tracks = Self.fetchRequest("TrackRecord", predicate: NSPredicate(format: "libraryID == %@ AND setlistID IN %@", libraryID, deletedSetlistIDs))
                for record in (try? context.fetch(tracks)) ?? [] { context.delete(record) }
                let annotations = Self.fetchRequest("AnnotationRecord", predicate: NSPredicate(format: "libraryID == %@ AND setlistID IN %@", libraryID, deletedSetlistIDs))
                for record in (try? context.fetch(annotations)) ?? [] { context.delete(record) }
            }
        }
        saveIfNeeded()
    }

    // MARK: - Core Data helpers

    private func refreshFolderRelationships(domain: FolderDomain, rootURL: URL) {
        let request = Self.fetchRequest(
            "FolderRecord",
            predicate: NSPredicate(format: "libraryID == %@ AND domain == %@", libraryID, domain.rawValue)
        )
        let records = (try? context.fetch(request)) ?? []
        var identifiersByPath: [String: String] = [:]
        for record in records {
            if let path = record.value(forKey: "relativePath") as? String,
               let identifier = record.value(forKey: "id") as? String {
                identifiersByPath[path] = identifier
            }
        }
        for record in records {
            guard let path = record.value(forKey: "relativePath") as? String else { continue }
            if path.isEmpty {
                record.setValue(nil, forKey: "parentFolderID")
            } else {
                let parentPath = URL(fileURLWithPath: path).deletingLastPathComponent().path
                let normalizedParent = parentPath == "." ? "" : parentPath
                record.setValue(identifiersByPath[normalizedParent], forKey: "parentFolderID")
            }
            record.setValue(Date(), forKey: "updatedAt")
        }

        if domain == .scores {
            let scoreRequest = Self.fetchRequest("ScoreRecord", predicate: NSPredicate(format: "libraryID == %@", libraryID))
            for score in (try? context.fetch(scoreRequest)) ?? [] {
                guard let path = score.value(forKey: "relativePath") as? String else { continue }
                let parent = URL(fileURLWithPath: path).deletingLastPathComponent().path
                score.setValue(identifiersByPath[parent == "." ? "" : parent], forKey: "folderID")
            }
        } else {
            let setlistRequest = Self.fetchRequest("SetlistRecord", predicate: NSPredicate(format: "libraryID == %@", libraryID))
            for setlist in (try? context.fetch(setlistRequest)) ?? [] {
                guard let path = setlist.value(forKey: "relativePath") as? String else { continue }
                let parent = URL(fileURLWithPath: path).deletingLastPathComponent().path
                setlist.setValue(identifiersByPath[parent == "." ? "" : parent], forKey: "folderID")
            }
        }
        saveIfNeeded()
    }

    private func saveIfNeeded() {
        guard context.hasChanges else { return }
        do { try context.save() }
        catch { print("MeloScore metadata save failed: \(error)") }
    }

    private static func loadOrCreateLibraryID(in context: NSManagedObjectContext) -> String {
        let request = fetchRequest("LibraryRecord", predicate: NSPredicate(format: "key == %@", "primary"))
        if let existing = (try? context.fetch(request))?.first,
           let identifier = existing.value(forKey: "id") as? String,
           UUID(uuidString: identifier) != nil {
            return identifier
        }
        let identifier = UUID().uuidString
        let record = NSEntityDescription.insertNewObject(forEntityName: "LibraryRecord", into: context)
        record.setValue(identifier, forKey: "id")
        record.setValue("primary", forKey: "key")
        record.setValue(Date(), forKey: "createdAt")
        record.setValue(Int64(1), forKey: "schemaVersion")
        do { try context.save() }
        catch { print("Could not save MeloScore Library ID: \(error)") }
        return identifier
    }

    private static func fetchRequest(_ entityName: String, predicate: NSPredicate) -> NSFetchRequest<NSManagedObject> {
        let request = NSFetchRequest<NSManagedObject>(entityName: entityName)
        request.predicate = predicate
        return request
    }

    private static func relativePath(of url: URL, under rootURL: URL) -> String {
        let root = rootURL.standardizedFileURL.path
        let path = url.standardizedFileURL.path
        if path == root { return "" }
        if path.hasPrefix(root + "/") { return String(path.dropFirst(root.count + 1)) }
        return path
    }

    private static func makeManagedObjectModel() -> NSManagedObjectModel {
        let model = NSManagedObjectModel()
        model.entities = [
            entity("LibraryRecord", attributes: [
                attribute("id", .stringAttributeType, optional: false),
                attribute("key", .stringAttributeType, optional: false),
                attribute("createdAt", .dateAttributeType, optional: false),
                attribute("schemaVersion", .integer64AttributeType, optional: true, defaultValue: 1),
                // Reserved for an optional future CloudKit Library association.
                attribute("cloudLibraryID", .stringAttributeType, optional: true),
                attribute("cloudSyncEnabled", .booleanAttributeType, optional: true, defaultValue: false)
            ]),
            entity("FolderRecord", attributes: [
                attribute("id", .stringAttributeType, optional: false),
                attribute("libraryID", .stringAttributeType, optional: false),
                attribute("domain", .stringAttributeType, optional: false),
                attribute("name", .stringAttributeType, optional: false),
                attribute("relativePath", .stringAttributeType, optional: false),
                attribute("parentFolderID", .stringAttributeType, optional: true),
                attribute("createdAt", .dateAttributeType, optional: false),
                attribute("updatedAt", .dateAttributeType, optional: false)
            ]),
            entity("ScoreRecord", attributes: [
                attribute("id", .stringAttributeType, optional: false),
                attribute("libraryID", .stringAttributeType, optional: false),
                attribute("folderID", .stringAttributeType, optional: true),
                attribute("fileName", .stringAttributeType, optional: false),
                attribute("relativePath", .stringAttributeType, optional: false),
                attribute("contentHash", .stringAttributeType, optional: true),
                attribute("createdAt", .dateAttributeType, optional: false),
                attribute("updatedAt", .dateAttributeType, optional: false)
            ]),
            entity("SetlistRecord", attributes: [
                attribute("id", .stringAttributeType, optional: false),
                attribute("libraryID", .stringAttributeType, optional: false),
                attribute("ownerLibraryID", .stringAttributeType, optional: true),
                attribute("folderID", .stringAttributeType, optional: true),
                attribute("name", .stringAttributeType, optional: false),
                attribute("relativePath", .stringAttributeType, optional: false),
                attribute("mode", .stringAttributeType, optional: false),
                attribute("sourceSetlistID", .stringAttributeType, optional: true),
                attribute("structureRevision", .integer64AttributeType, optional: false, defaultValue: 1),
                attribute("createdAt", .dateAttributeType, optional: false),
                attribute("updatedAt", .dateAttributeType, optional: false)
            ]),
            entity("TrackRecord", attributes: [
                attribute("id", .stringAttributeType, optional: false),
                attribute("libraryID", .stringAttributeType, optional: false),
                attribute("setlistID", .stringAttributeType, optional: false),
                attribute("scoreID", .stringAttributeType, optional: false),
                attribute("position", .integer64AttributeType, optional: false, defaultValue: 0),
                attribute("transpositionSemitones", .integer64AttributeType, optional: false, defaultValue: 0),
                attribute("createdAt", .dateAttributeType, optional: false),
                attribute("updatedAt", .dateAttributeType, optional: false)
            ]),
            entity("AnnotationRecord", attributes: [
                attribute("id", .stringAttributeType, optional: false),
                attribute("libraryID", .stringAttributeType, optional: false),
                attribute("scoreID", .stringAttributeType, optional: true),
                attribute("setlistID", .stringAttributeType, optional: true),
                attribute("trackID", .stringAttributeType, optional: true),
                attribute("pageNumber", .integer64AttributeType, optional: false, defaultValue: 1),
                attribute("layer", .stringAttributeType, optional: false),
                attribute("relativePath", .stringAttributeType, optional: false),
                attribute("createdAt", .dateAttributeType, optional: false),
                attribute("updatedAt", .dateAttributeType, optional: false)
            ])
        ]
        return model
    }

    private static func entity(_ name: String, attributes: [NSAttributeDescription]) -> NSEntityDescription {
        let description = NSEntityDescription()
        description.name = name
        description.managedObjectClassName = "NSManagedObject"
        // Keep metadata attributes optional so this model can be evolved toward
        // NSPersistentCloudKitContainer later. Required values are enforced by
        // LibraryMetadataStore's write methods, not by non-optional columns.
        attributes.forEach { $0.isOptional = true }
        description.properties = attributes
        return description
    }

    private static func attribute(
        _ name: String,
        _ type: NSAttributeType,
        optional: Bool,
        defaultValue: Any? = nil
    ) -> NSAttributeDescription {
        let description = NSAttributeDescription()
        description.name = name
        description.attributeType = type
        description.isOptional = optional
        description.defaultValue = defaultValue
        return description
    }
}
