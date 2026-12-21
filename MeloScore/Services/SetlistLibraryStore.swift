import Foundation
import CryptoKit
import UIKit
import PencilKit
import SwiftUI
import UniformTypeIdentifiers
import Combine

struct SetlistBrowserEntry: Identifiable, Hashable {
    let url: URL
    let isDirectory: Bool

    var id: String { url.standardizedFileURL.path }
}

struct SetlistFolderNode: Identifiable, Hashable {
    let url: URL
    let children: [SetlistFolderNode]

    var id: String { url.standardizedFileURL.path }
    var name: String { url.lastPathComponent }
}

private struct SetlistScoreLink: Codable {
    var sourcePath: String
    var displayName: String
    // Stable path relative to the MeloScore library. Optional for older links.
    var relativeSourcePath: String? = nil
}

struct SetlistDocument: Codable {
    var name: String
    // Kept as absolute paths for compatibility with earlier app builds.
    var scorePaths: [String]
    var setlistID: String? = nil
    // Legacy offsets keyed by absolute score path.
    var savedTranspositions: [String: Int]? = nil
    // Build 68+ uses paths relative to Documents/MeloScore so container UUID
    // changes during app restore/update do not break Setlist references.
    var scoreReferenceVersion: Int? = nil
    var scoreRelativePaths: [String]? = nil
    var relativeSavedTranspositions: [String: Int]? = nil
    // Build 91: trackIDs identify each appearance of a score inside this Setlist.
    // scoreIDs is retained as a legacy alias for bundles and older builds.
    var trackIDs: [String]? = nil
    var scoreIDs: [String]? = nil
    // Global Score Library IDs can repeat when one score appears more than once.
    var libraryScoreIDs: [String]? = nil
    // Per-occurrence transposition; unlike path-based legacy maps, duplicates may differ.
    var trackTranspositions: [String: Int]? = nil
    var ownerLibraryID: String? = nil
    var mode: SetlistMode? = nil
    var structureRevision: Int? = nil
    // Source identity is informational; imported Setlists receive their own local setlistID.
    var sourceSetlistID: String? = nil
}

struct SetlistTrackSummary: Identifiable {
    let index: Int
    let url: URL
    let isAvailable: Bool
    let originalKey: String?
    let savedKey: String?
    let bpm: Int?
    var id: String { "\(index)-\(url.path)" }
    var fileType: String { url.pathExtension.uppercased() }
    var displayName: String { ScoreDisplayName.forURL(url) }
}

/// Immutable, pre-resolved data used by SetlistReaderScreen. Resolving the
/// Setlist JSON once avoids one disk read per track during initial rendering.
struct SetlistReaderTrack: Identifiable {
    let setlistIndex: Int
    let url: URL
    let savedTransposition: Int
    let trackID: String
    let scoreID: String // Permanent Library-wide Score ID.

    var id: String { trackID }
}

struct SetlistReaderSnapshot {
    let setlistID: String
    let tracks: [SetlistReaderTrack]
}

struct PendingSetlistTrashRequest: Identifiable {
    let id = UUID()
    let setlistURLs: [URL]
    let sharedScoreFolderURLs: [URL]
}

private struct SharedSetlistFolderMarker: Codable {
    let setlistID: String
    let setlistName: String
    let sourceSetlistID: String?
}

private struct SetlistTrashOriginManifest: Codable {
    var origins: [String: String] = [:]
}

@MainActor
final class SetlistLibraryStore: ObservableObject {
    let rootURL: URL
    let trashURL: URL
    let sharedSetlistsURL: URL
    let scoreRootURL: URL
    private let scoreLibraryStore: ScoreLibraryStore

    @Published private(set) var entries: [SetlistBrowserEntry] = []
    @Published private(set) var folderTree: [SetlistFolderNode] = []
    @Published private(set) var sharedFolderTree: [SetlistFolderNode] = []
    @Published var selectedFolderURL: URL
    @Published private(set) var isShowingTrash = false
    @Published private(set) var isShowingSharedSetlists = false
    @Published private(set) var sharedItemCount = 0
    @Published private(set) var trashItemCount = 0
    @Published var selectedSetlistURL: URL?
    @Published private(set) var setlistContentRevision = 0
    @Published private(set) var pendingTrashRequest: PendingSetlistTrashRequest?

    private var scoreMetadataCache: [String: (key: Int?, bpm: Int?)] = [:]
    private var sharedScoreChecksumCache: [String: String] = [:]
    private let fileManager = FileManager.default
    private let linkExtension = "scorelink"
    private let setlistExtension = "setlist"
    private let trashOriginManifestName = ".meloscore-setlist-trash-origins.json"
    private let supportedScoreExtensions: Set<String> = ["mscz", "mscx", "pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"]

    init(scoreLibraryStore: ScoreLibraryStore) {
        self.scoreLibraryStore = scoreLibraryStore
        let documents = fileManager.urls(for: .documentDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory(), isDirectory: true).appendingPathComponent("Documents", isDirectory: true)
        let root = documents.appendingPathComponent("Setlist Library", isDirectory: true)
        rootURL = root
        trashURL = root.appendingPathComponent(".Trash", isDirectory: true)
        sharedSetlistsURL = root.appendingPathComponent("Shared Setlists", isDirectory: true)
        scoreRootURL = scoreLibraryStore.rootURL
        selectedFolderURL = root

        do {
            try fileManager.createDirectory(at: root, withIntermediateDirectories: true)
            try fileManager.createDirectory(at: trashURL, withIntermediateDirectories: true)
            try fileManager.createDirectory(at: sharedSetlistsURL, withIntermediateDirectories: true)
        } catch {
            print("Setlist Library initialisation failed: \(error)")
        }
        // Convert old absolute-path setlist documents to the additive, stable
        // relative-reference format. Legacy fields remain in place for older builds.
        migrateLegacySetlistReferences()
        migrateLegacySharedSetlistsIntoCollection()
        refresh()
    }

    func refresh() {
        reconcileCoreDataMetadata()
        folderTree = makeFolderTree(at: rootURL)
        sharedFolderTree = makeFolderTree(at: sharedSetlistsURL)
        if !isInsideSetlist(selectedFolderURL) || !fileManager.fileExists(atPath: selectedFolderURL.path) {
            selectedFolderURL = rootURL
        }
        isShowingTrash = isInTrash(selectedFolderURL)
        isShowingSharedSetlists = !isShowingTrash && isInSharedSetlists(selectedFolderURL)
        entries = readEntries(in: selectedFolderURL)
        trashItemCount = readEntries(in: trashURL).count
        sharedItemCount = readEntries(in: sharedSetlistsURL).count
    }

    func selectRoot() {
        selectFolder(rootURL)
    }

    func selectFolder(_ url: URL) {
        let target = url.standardizedFileURL
        guard isInsideSetlist(target), isDirectory(target), fileManager.fileExists(atPath: target.path) else { return }
        selectedFolderURL = target
        isShowingTrash = isInTrash(target)
        isShowingSharedSetlists = !isShowingTrash && isInSharedSetlists(target)
        entries = readEntries(in: target)
    }

    func selectSharedSetlists() {
        do {
            try fileManager.createDirectory(at: sharedSetlistsURL, withIntermediateDirectories: true)
        } catch {
            print("Could not open Shared Setlists: \(error.localizedDescription)")
            return
        }
        selectFolder(sharedSetlistsURL)
    }

    func selectTrash() {
        selectedFolderURL = trashURL
        isShowingTrash = true
        isShowingSharedSetlists = false
        entries = readEntries(in: trashURL)
    }

    func createFolder(named rawName: String) -> Bool {
        createFolder(named: rawName, in: selectedFolderURL) != nil
    }

    @discardableResult
    func createFolder(named rawName: String, in parentURL: URL) -> URL? {
        let parent = parentURL.standardizedFileURL
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isInsideSetlist(parent), !isInTrash(parent), isDirectory(parent),
              fileManager.fileExists(atPath: parent.path), isValidName(name),
              parent != trashURL.standardizedFileURL else { return nil }
        let destination = parent.appendingPathComponent(name, isDirectory: true)
        guard !fileManager.fileExists(atPath: destination.path) else { return nil }
        do {
            try fileManager.createDirectory(at: destination, withIntermediateDirectories: false)
            refresh()
            return destination
        } catch {
            print("Could not create Setlist folder: \(error.localizedDescription)")
            return nil
        }
    }

    @discardableResult
    func renameFolder(_ url: URL, to rawName: String) -> Bool {
        let source = url.standardizedFileURL
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isInsideSetlist(source), !isInTrash(source), isDirectory(source),
              source != rootURL.standardizedFileURL, source != trashURL.standardizedFileURL,
              source != sharedSetlistsURL.standardizedFileURL, isValidName(name),
              fileManager.fileExists(atPath: source.path) else { return false }
        let destination = source.deletingLastPathComponent().appendingPathComponent(name, isDirectory: true)
        guard destination.standardizedFileURL == source || !fileManager.fileExists(atPath: destination.path) else { return false }
        guard destination.standardizedFileURL != source else { return true }
        do {
            try fileManager.moveItem(at: source, to: destination)
            LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: source, to: destination)
            if isSameOrDescendant(selectedFolderURL, of: source) {
                let suffix = String(selectedFolderURL.standardizedFileURL.path.dropFirst(source.path.count))
                selectedFolderURL = URL(fileURLWithPath: destination.path + suffix, isDirectory: true)
            }
            refresh()
            return true
        } catch {
            print("Could not rename Setlist folder: \(error.localizedDescription)")
            return false
        }
    }

    /// Add references to MeloScore files. The original files are never copied or moved.
    func addScoreLinks(_ sourceURLs: [URL], into destination: URL? = nil) {
        let targetFolder = (destination ?? selectedFolderURL).standardizedFileURL
        guard isInsideSetlist(targetFolder), isDirectory(targetFolder), !isInTrash(targetFolder),
              !isInSharedSetlists(targetFolder) else { return }

        for source in sourceURLs {
            let normalizedSource = source.standardizedFileURL
            guard supportedScoreExtensions.contains(normalizedSource.pathExtension.lowercased()),
                  fileManager.fileExists(atPath: normalizedSource.path) else { continue }

            let alreadyLinked = readEntries(in: targetFolder).contains { entry in
                guard !entry.isDirectory, let linked = self.sourceURL(for: entry) else { return false }
                return linked.standardizedFileURL == normalizedSource
            }
            guard !alreadyLinked else { continue }

            let baseName = ScoreDisplayName.forURL(normalizedSource)
            let destinationURL = uniqueLinkURL(for: baseName, in: targetFolder)
            let payload = SetlistScoreLink(
                sourcePath: normalizedSource.path,
                displayName: baseName,
                relativeSourcePath: persistentReference(for: normalizedSource)
            )
            do {
                let data = try JSONEncoder().encode(payload)
                try data.write(to: destinationURL, options: .atomic)
            } catch {
                print("Could not add Setlist score link: \(error)")
            }
        }
        refresh()
    }

    /// Creates a new named Setlist or updates an existing one. The JSON document
    /// remains the portable file representation; Core Data stores stable IDs,
    /// ownership, folder relationships and per-track metadata.
    @discardableResult
    func saveSetlist(named rawName: String, tracks: [SetlistTrackInput], editingURL: URL? = nil) -> Bool {
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isValidName(name) else { return false }

        let destinationFolder: URL
        if let editingURL {
            let existing = editingURL.standardizedFileURL
            guard isInsideSetlist(existing), !isInTrash(existing),
                  existing.pathExtension.lowercased() == setlistExtension,
                  let existingDocument = readSetlist(at: existing),
                  canEdit(document: existingDocument) else { return false }
            destinationFolder = existing.deletingLastPathComponent().standardizedFileURL
        } else {
            destinationFolder = selectedFolderURL.standardizedFileURL
        }
        guard isInsideSetlist(destinationFolder), !isInTrash(destinationFolder),
              !isInSharedSetlists(destinationFolder),
              isDirectory(destinationFolder), fileManager.fileExists(atPath: destinationFolder.path) else { return false }

        let existingDocument = editingURL.flatMap { readSetlist(at: $0.standardizedFileURL) }
        var normalizedTracks: [SetlistTrackInput] = []
        var usedTrackIDs: Set<String> = []
        for track in tracks {
            let url = track.url.standardizedFileURL
            guard supportedScoreExtensions.contains(url.pathExtension.lowercased()) else { continue }
            var trackID = track.trackID
            if UUID(uuidString: trackID) == nil || !usedTrackIDs.insert(trackID).inserted {
                trackID = UUID().uuidString
                usedTrackIDs.insert(trackID)
            }
            normalizedTracks.append(SetlistTrackInput(trackID: trackID, url: url))
        }

        let legacyPaths = normalizedTracks.map { $0.url.path }
        let stablePaths = normalizedTracks.map { persistentReference(for: $0.url) }
        let destinationURL: URL
        if let editingURL {
            let existing = editingURL.standardizedFileURL
            let desiredName = "\(name).\(setlistExtension)"
            destinationURL = existing.lastPathComponent == desiredName
                ? existing
                : uniqueSetlistDocumentURL(for: name, in: destinationFolder, excluding: existing)
        } else {
            destinationURL = uniqueSetlistDocumentURL(for: name, in: destinationFolder, excluding: nil)
        }

        let storedName = destinationURL.deletingPathExtension().lastPathComponent
        let trackIDs = normalizedTracks.map(\.trackID)
        let libraryMetadata = LibraryMetadataStore.shared
        let previousTrackIDs = existingDocument.map { ensuredTrackIDs(for: $0) } ?? []
        let previousLibraryScoreIDs = existingDocument?.libraryScoreIDs ?? []
        var previousGlobalScoreByTrack: [String: String] = [:]
        for (index, trackID) in previousTrackIDs.enumerated() {
            if let scoreID = previousLibraryScoreIDs[safe: index] {
                previousGlobalScoreByTrack[trackID] = scoreID
            }
        }

        var globalScoreIDs: [String] = []
        globalScoreIDs.reserveCapacity(normalizedTracks.count)
        for track in normalizedTracks {
            if fileManager.fileExists(atPath: track.url.path) {
                globalScoreIDs.append(libraryMetadata.ensureScoreID(for: track.url, scoreRootURL: scoreRootURL))
            } else if let preserved = previousGlobalScoreByTrack[track.trackID] {
                globalScoreIDs.append(preserved)
            } else {
                globalScoreIDs.append(UUID().uuidString)
            }
        }

        var relativeOffsets = migratedTranspositions(from: existingDocument)
        for reference in stablePaths where relativeOffsets[reference] == nil {
            relativeOffsets[reference] = 0
        }
        relativeOffsets = relativeOffsets.filter { Set(stablePaths).contains($0.key) }

        var trackOffsets = existingDocument?.trackTranspositions ?? [:]
        let existingTrackIDSet = Set(previousTrackIDs)
        for (track, reference) in zip(normalizedTracks, stablePaths) where trackOffsets[track.trackID] == nil {
            // A newly added appearance starts independently at the score's original key.
            // Existing appearances retain their own saved key when the Setlist is edited.
            trackOffsets[track.trackID] = existingTrackIDSet.contains(track.trackID) ? (relativeOffsets[reference] ?? 0) : 0
        }
        trackOffsets = trackOffsets.filter { Set(trackIDs).contains($0.key) }

        var compatibilityOffsets: [String: Int] = [:]
        for (track, reference) in zip(normalizedTracks, stablePaths) {
            compatibilityOffsets[track.url.path] = trackOffsets[track.trackID] ?? relativeOffsets[reference] ?? 0
        }

        let setlistID = existingDocument?.setlistID.flatMap { UUID(uuidString: $0) != nil ? $0 : nil } ?? UUID().uuidString
        let ownerLibraryID = existingDocument?.ownerLibraryID ?? libraryMetadata.libraryID
        let mode = existingDocument?.mode ?? .personal
        let oldTrackIDs = existingDocument.map { ensuredTrackIDs(for: $0) } ?? []
        let oldReferences = existingDocument?.scoreRelativePaths ?? existingDocument?.scorePaths.map { persistentReference(for: resolveScoreReference($0)) } ?? []
        let newStructure = trackIDs != oldTrackIDs || stablePaths != oldReferences
        let structureRevision = max(1, existingDocument?.structureRevision ?? 1) + (existingDocument == nil || newStructure ? (existingDocument == nil ? 0 : 1) : 0)

        let document = SetlistDocument(
            name: storedName,
            scorePaths: legacyPaths,
            setlistID: setlistID,
            savedTranspositions: compatibilityOffsets,
            scoreReferenceVersion: 2,
            scoreRelativePaths: stablePaths,
            relativeSavedTranspositions: relativeOffsets,
            trackIDs: trackIDs,
            scoreIDs: trackIDs, // Legacy alias used by existing Setlist bundle schema.
            libraryScoreIDs: globalScoreIDs,
            trackTranspositions: trackOffsets,
            ownerLibraryID: ownerLibraryID,
            mode: mode,
            structureRevision: structureRevision,
            sourceSetlistID: existingDocument?.sourceSetlistID
        )
        guard let data = try? JSONEncoder().encode(document) else { return false }

        var didMoveExisting = false
        let originalURL = editingURL?.standardizedFileURL
        do {
            if let originalURL, originalURL != destinationURL {
                try fileManager.moveItem(at: originalURL, to: destinationURL)
                LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: originalURL, to: destinationURL)
                didMoveExisting = true
            }
            try data.write(to: destinationURL, options: .atomic)
            metadataForSetlist(document, at: destinationURL)
            refresh()
            return true
        } catch {
            if didMoveExisting, let originalURL, fileManager.fileExists(atPath: destinationURL.path) {
                try? fileManager.moveItem(at: destinationURL, to: originalURL)
            }
            print("Could not save Setlist document: \(error)")
            return false
        }
    }

    /// Compatibility overload for callers which still supply a plain URL list.
    /// Each URL becomes a separate track occurrence.
    @discardableResult
    func saveSetlist(named rawName: String, scoreURLs: [URL], editingURL: URL? = nil) -> Bool {
        let oldTracks = editingURL.map { editorTracks(for: $0) } ?? []
        var oldIDsByPath: [String: [String]] = [:]
        for track in oldTracks {
            oldIDsByPath[track.url.standardizedFileURL.path, default: []].append(track.trackID)
        }
        var consumed: [String: Int] = [:]
        let tracks = scoreURLs.map { url -> SetlistTrackInput in
            let path = url.standardizedFileURL.path
            let index = consumed[path, default: 0]
            consumed[path] = index + 1
            let preserved = oldIDsByPath[path].flatMap { $0.indices.contains(index) ? $0[index] : nil }
            return SetlistTrackInput(trackID: preserved ?? UUID().uuidString, url: url)
        }
        return saveSetlist(named: rawName, tracks: tracks, editingURL: editingURL)
    }

    /// Returns ordered editor tracks, migrating old documents in place while
    /// preserving the old per-track IDs so existing handwriting paths continue
    /// to resolve after Build 91.
    func editorTracks(for setlistURL: URL) -> [SetlistTrackInput] {
        let url = setlistURL.standardizedFileURL
        guard var document = readSetlist(at: url) else { return [] }
        let tracks = document.scorePaths.enumerated().map { index, legacyPath in
            let reference = storedReference(at: index, in: document)
            let scoreURL = resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
            return SetlistTrackInput(trackID: ensuredTrackIDs(for: document)[safe: index] ?? UUID().uuidString, url: scoreURL)
        }
        let trackIDs = tracks.map(\.trackID)
        let globalIDs = ensuredLibraryScoreIDs(for: document, scoreURLs: tracks.map(\.url))
        var changed = document.trackIDs != trackIDs || document.scoreIDs != trackIDs || document.libraryScoreIDs != globalIDs
        document.trackIDs = trackIDs
        document.scoreIDs = trackIDs
        document.libraryScoreIDs = globalIDs
        if document.setlistID == nil { document.setlistID = UUID().uuidString; changed = true }
        if document.ownerLibraryID == nil { document.ownerLibraryID = LibraryMetadataStore.shared.libraryID; changed = true }
        if document.mode == nil { document.mode = .personal; changed = true }
        if document.structureRevision == nil { document.structureRevision = 1; changed = true }
        if changed, !isInSharedSetlists(url), let data = try? JSONEncoder().encode(document) {
            try? data.write(to: url, options: .atomic)
            setlistContentRevision &+= 1
        }
        metadataForSetlist(document, at: url)
        return tracks
    }

    func setlistDocument(at url: URL) -> SetlistDocument? {
        readSetlist(at: url.standardizedFileURL)
    }

    func canEditSetlist(at url: URL) -> Bool {
        guard let document = readSetlist(at: url.standardizedFileURL) else { return false }
        return canEdit(document: document)
    }

    /// Creates a fully independent personal Setlist based on a received Shared Snapshot.
    /// Every occurrence receives a new Track ID so its key and handwriting are private.
    @discardableResult
    func createPersonalCopy(
        from sourceURL: URL,
        named proposedName: String? = nil,
        into destinationFolder: URL? = nil
    ) -> URL? {
        let sourceURL = sourceURL.standardizedFileURL
        guard isInSharedSetlists(sourceURL),
              let source = readSetlist(at: sourceURL),
              (source.mode ?? .personal) == .sharedSnapshot else { return nil }
        let destinationFolder = (destinationFolder ?? selectedFolderURL).standardizedFileURL
        guard isInsideSetlist(destinationFolder), !isInTrash(destinationFolder),
              !isInSharedSetlists(destinationFolder), isDirectory(destinationFolder),
              fileManager.fileExists(atPath: destinationFolder.path) else { return nil }
        let sourceID = source.setlistID ?? UUID().uuidString
        let sourceTracks = editorTracks(for: sourceURL)
        let newTracks = sourceTracks.map { SetlistTrackInput(trackID: UUID().uuidString, url: $0.url) }
        let destinationName = (proposedName?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? proposedName!.trimmingCharacters(in: .whitespacesAndNewlines)
            : "\(source.name) (Copy)"
        guard isValidName(destinationName) else { return nil }
        let destination = uniqueSetlistDocumentURL(for: destinationName, in: destinationFolder, excluding: nil)
        let newTrackIDs = newTracks.map(\.trackID)
        let oldTrackIDs = ensuredTrackIDs(for: source)
        var offsets: [String: Int] = [:]
        for (index, newTrack) in newTracks.enumerated() {
            if let oldID = oldTrackIDs[safe: index] {
                offsets[newTrack.trackID] = source.trackTranspositions?[oldID]
                    ?? transpositionOffset(
                        for: newTrack.url,
                        reference: storedReference(at: index, in: source),
                        legacyPath: source.scorePaths[safe: index] ?? newTrack.url.path,
                        in: source
                    )
            }
        }
        let references = newTracks.map { persistentReference(for: $0.url) }
        let legacyPaths = newTracks.map { $0.url.path }
        // Legacy path-keyed maps cannot represent two appearances of the same
        // physical score. Keep a best-effort compatibility value there; the
        // authoritative per-occurrence values live in trackTranspositions.
        var relativeOffsets: [String: Int] = [:]
        var legacyOffsets: [String: Int] = [:]
        for index in newTracks.indices {
            let value = offsets[newTracks[index].trackID] ?? 0
            relativeOffsets[references[index]] = value
            legacyOffsets[legacyPaths[index]] = value
        }
        let document = SetlistDocument(
            name: destination.deletingPathExtension().lastPathComponent,
            scorePaths: legacyPaths,
            setlistID: UUID().uuidString,
            savedTranspositions: legacyOffsets,
            scoreReferenceVersion: 2,
            scoreRelativePaths: references,
            relativeSavedTranspositions: relativeOffsets,
            trackIDs: newTrackIDs,
            scoreIDs: newTrackIDs,
            libraryScoreIDs: ensuredLibraryScoreIDs(for: source, scoreURLs: sourceTracks.map(\.url)),
            trackTranspositions: offsets,
            ownerLibraryID: LibraryMetadataStore.shared.libraryID,
            mode: .personalCopy,
            structureRevision: 1,
            sourceSetlistID: sourceID
        )
        do {
            let data = try JSONEncoder().encode(document)
            try data.write(to: destination, options: .atomic)
            metadataForSetlist(document, at: destination)
            selectedFolderURL = destinationFolder
            isShowingTrash = false
            isShowingSharedSetlists = false
            refresh()
            return destination
        } catch {
            print("Could not create Personal Copy: \(error.localizedDescription)")
            return nil
        }
    }

    /// Returns a permanent Score ID for a track, adding IDs lazily to old Setlist
    /// documents without changing their score references or user annotations.
    func scoreID(for scoreURL: URL, in setlistURL: URL) -> String? {
        let setlistFile = setlistURL.standardizedFileURL
        guard let document = readSetlist(at: setlistFile) else { return nil }
        let target = scoreURL.standardizedFileURL
        guard let targetIndex = document.scorePaths.indices.first(where: { index in
            let reference = storedReference(at: index, in: document)
            return resolveScoreReference(reference, fallbackAbsolutePath: document.scorePaths[index]).standardizedFileURL == target
        }) else { return nil }
        return scoreID(at: targetIndex, in: setlistFile)
    }

    /// Returns the permanent identity of a specific Setlist track, including
    /// repeated appearances of the same score file in one Setlist.
    func scoreID(at trackIndex: Int, in setlistURL: URL) -> String? {
        let setlistFile = setlistURL.standardizedFileURL
        guard var document = readSetlist(at: setlistFile),
              document.scorePaths.indices.contains(trackIndex) else { return nil }
        let identifiers = ensuredScoreIDs(for: document)
        if document.scoreIDs != identifiers, !isInSharedSetlists(setlistFile) {
            document.scoreIDs = identifiers
            do {
                try JSONEncoder().encode(document).write(to: setlistFile, options: .atomic)
                setlistContentRevision &+= 1
            } catch {
                print("Could not save Setlist Score IDs: \(error.localizedDescription)")
            }
        }
        return identifiers[safe: trackIndex]
    }

    func exportSetlistBundle(at setlistURL: URL, includeAnnotations: Bool) throws -> URL {
        let setlistFile = setlistURL.standardizedFileURL
        guard !isInSharedSetlists(setlistFile),
              var document = readSetlist(at: setlistFile), canEdit(document: document) else {
            throw SetlistSharingService.BundleError.invalidBundle("Shared Setlists are read-only. Create a Personal Copy before sharing again.")
        }
        let setlistID = setlistIdentity(for: setlistFile)
        guard UUID(uuidString: setlistID) != nil else {
            throw SetlistSharingService.BundleError.invalidBundle("A permanent Setlist ID could not be saved.")
        }
        document.setlistID = setlistID
        let scoreURLs = setlistScoreURLs(for: setlistFile)
        let trackIDs = ensuredTrackIDs(for: document)
        let libraryScoreIDs = ensuredLibraryScoreIDs(for: document, scoreURLs: scoreURLs)
        document.trackIDs = trackIDs
        document.scoreIDs = trackIDs
        document.libraryScoreIDs = libraryScoreIDs
        if document.ownerLibraryID == nil, (document.mode ?? .personal) != .sharedSnapshot {
            document.ownerLibraryID = LibraryMetadataStore.shared.libraryID
        }
        if document.mode == nil { document.mode = .personal }
        if document.structureRevision == nil { document.structureRevision = 1 }
        try JSONEncoder().encode(document).write(to: setlistFile, options: .atomic)
        metadataForSetlist(document, at: setlistFile)

        var tracks: [(scoreID: String, libraryScoreID: String, displayName: String, fileType: String, originalKey: Int?, savedOffset: Int, displaySettings: SetlistSharingService.DisplaySettings?, data: Data)] = []
        var scoreHashes: [String: String] = [:]
        for index in scoreURLs.indices {
            let url = scoreURLs[index].standardizedFileURL
            guard fileManager.fileExists(atPath: url.path),
                  let data = try? Data(contentsOf: url, options: [.mappedIfSafe]) else {
                throw SetlistSharingService.BundleError.missingScore(scoreURLs[index].lastPathComponent)
            }
            let scoreID = trackIDs[safe: index] ?? UUID().uuidString
            let digest = SetlistSharingService.sha256(data)
            scoreHashes[scoreID] = digest
            tracks.append((
                scoreID: scoreID,
                libraryScoreID: libraryScoreIDs[safe: index] ?? UUID().uuidString,
                displayName: ScoreDisplayName.forURL(url),
                fileType: url.pathExtension.lowercased(),
                originalKey: scoreMetadata(for: url).0,
                savedOffset: document.trackTranspositions?[scoreID] ?? savedTransposition(for: url, in: setlistFile),
                displaySettings: savedDisplaySettings(for: setlistID, scoreID: scoreID, scoreURL: url),
                data: data
            ))
        }
        guard !tracks.isEmpty else { throw SetlistSharingService.BundleError.noTracks }

        var annotationRecords: [SetlistSharingService.AnnotationPayload] = []
        if includeAnnotations {
            let annotationDirectory = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("ScoreAnnotations", isDirectory: true)
            let privateAnnotationURLs = (try? fileManager.contentsOfDirectory(at: annotationDirectory, includingPropertiesForKeys: nil)) ?? []
            let sharedRoot = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("LeaderSharedAnnotations", isDirectory: true)
                .appendingPathComponent(setlistID, isDirectory: true)

            for (index, scoreURL) in scoreURLs.enumerated() {
                let scoreID = trackIDs[safe: index] ?? UUID().uuidString
                // Export both the sender's own notes and the editable shared layer.
                // These are merged only into the outgoing copy; the local layers remain separate.
                let identities = [
                    "setlist:\(setlistID)|score-id:\(scoreID)",
                    "setlist:\(setlistID)|score:\(scoreURL.standardizedFileURL.path)"
                ]
                var privateDrawingURLs: [Int: URL] = [:]
                for identity in identities {
                    let key = SHA256.hash(data: Data(identity.utf8)).map { String(format: "%02x", $0) }.joined()
                    let prefix = key + "-page-"
                    for annotationURL in privateAnnotationURLs where annotationURL.lastPathComponent.hasPrefix(prefix) && annotationURL.pathExtension == "drawing" {
                        let remainder = annotationURL.deletingPathExtension().lastPathComponent.dropFirst(prefix.count)
                        if let page = Int(remainder), page > 0, privateDrawingURLs[page] == nil {
                            privateDrawingURLs[page] = annotationURL
                        }
                    }
                }

                let sharedScoreDirectory = sharedRoot.appendingPathComponent(scoreID, isDirectory: true)
                let sharedIndexURL = sharedRoot.appendingPathComponent("index.json")
                let sharedIndex = (try? Data(contentsOf: sharedIndexURL))
                    .flatMap { try? JSONDecoder().decode(SetlistSharingService.SharedAnnotationIndex.self, from: $0) }
                let sharedAnnotationsAreCurrent = sharedIndex?.scoreChecksums[scoreID] == scoreHashes[scoreID]
                var sharedDrawingURLs: [Int: URL] = [:]
                var sharedPortableURLs: [Int: URL] = [:]
                var sharedPNGURLs: [Int: URL] = [:]
                var sharedBackgroundPNGURLs: [Int: URL] = [:]
                if sharedAnnotationsAreCurrent {
                    let contents = (try? fileManager.contentsOfDirectory(at: sharedScoreDirectory, includingPropertiesForKeys: nil)) ?? []
                    for itemURL in contents {
                        let name = itemURL.lastPathComponent
                        guard name.hasPrefix("page-"),
                              let pageToken = name.dropFirst(5).split(separator: ".", maxSplits: 1).first,
                              let page = Int(pageToken), page > 0 else { continue }
                        let lowerName = itemURL.lastPathComponent.lowercased()
                        if lowerName.hasSuffix(".strokes.json") {
                            sharedPortableURLs[page] = itemURL
                        } else {
                            switch itemURL.pathExtension.lowercased() {
                            case "drawing": sharedDrawingURLs[page] = itemURL
                            case "png":
                                if lowerName.hasSuffix(".background.png") {
                                    sharedBackgroundPNGURLs[page] = itemURL
                                } else {
                                    sharedPNGURLs[page] = itemURL
                                }
                            default: break
                            }
                        }
                    }
                }

                let pages = Set(privateDrawingURLs.keys)
                    .union(sharedDrawingURLs.keys)
                    .union(sharedPortableURLs.keys)
                    .union(sharedPNGURLs.keys)
                    .union(sharedBackgroundPNGURLs.keys)
                    .sorted()
                for page in pages {
                    var drawings: [PKDrawing] = []
                    if let url = privateDrawingURLs[page],
                       let data = try? Data(contentsOf: url),
                       let drawing = try? PKDrawing(data: data), !drawing.strokes.isEmpty {
                        drawings.append(drawing)
                    }
                    var sharedEditableLayerLoaded = false
                    if let url = sharedDrawingURLs[page],
                       let data = try? Data(contentsOf: url),
                       let drawing = try? PKDrawing(data: data), !drawing.strokes.isEmpty {
                        drawings.append(drawing)
                        sharedEditableLayerLoaded = true
                    } else if let url = sharedPortableURLs[page],
                              let data = try? Data(contentsOf: url),
                              let drawing = SetlistSharingService.makePKDrawing(fromPortableData: data, canvasSize: UIScreen.main.bounds.size),
                              !drawing.strokes.isEmpty {
                        drawings.append(drawing)
                        sharedEditableLayerLoaded = true
                    }

                    let combinedDrawing = PKDrawing(strokes: drawings.flatMap(\.strokes))
                    let storedBackground = sharedBackgroundPNGURLs[page].flatMap { try? Data(contentsOf: $0) }
                    // A legacy PNG without editable Stroke data is a raster base.
                    // A PNG beside an editable layer is only its preview and must
                    // not be composited again (which would double the ink).
                    let legacyRasterBase = sharedEditableLayerLoaded ? nil : sharedPNGURLs[page].flatMap { try? Data(contentsOf: $0) }
                    let backgroundPNGData = storedBackground ?? legacyRasterBase
                    let existingPreview = sharedPNGURLs[page].flatMap { try? Data(contentsOf: $0) }
                    var pngData: Data?
                    var nativeDrawingData: Data?
                    var portableDrawingData: Data?

                    if !combinedDrawing.strokes.isEmpty {
                        let canvasSize = UIScreen.main.bounds.size
                        let vectorImage = combinedDrawing.image(from: CGRect(origin: .zero, size: canvasSize), scale: UIScreen.main.scale)
                        let composedImage: UIImage
                        if let backgroundPNGData, let baseImage = UIImage(data: backgroundPNGData) {
                            UIGraphicsBeginImageContextWithOptions(canvasSize, false, UIScreen.main.scale)
                            baseImage.draw(in: CGRect(origin: .zero, size: canvasSize))
                            vectorImage.draw(in: CGRect(origin: .zero, size: canvasSize))
                            composedImage = UIGraphicsGetImageFromCurrentImageContext() ?? vectorImage
                            UIGraphicsEndImageContext()
                        } else {
                            composedImage = vectorImage
                        }
                        pngData = composedImage.pngData()
                        nativeDrawingData = combinedDrawing.dataRepresentation()
                        portableDrawingData = try SetlistSharingService.portableHandwritingData(from: combinedDrawing, canvasSize: canvasSize)
                    } else {
                        pngData = existingPreview ?? backgroundPNGData
                    }

                    guard let pngData else { continue }
                    annotationRecords.append(SetlistSharingService.AnnotationPayload(
                        scoreID: scoreID,
                        page: page,
                        pngData: pngData,
                        nativeDrawingData: nativeDrawingData,
                        portableDrawingData: portableDrawingData,
                        backgroundPNGData: combinedDrawing.strokes.isEmpty ? nil : backgroundPNGData,
                        scoreSHA256: scoreHashes[scoreID] ?? ""
                    ))
                }
            }
        }

        let (manifest, files) = try SetlistSharingService.makeManifest(
            setlistID: setlistID,
            ownerLibraryID: document.ownerLibraryID,
            setlistName: document.name,
            tracks: tracks,
            annotationRecords: annotationRecords,
            includeAnnotations: includeAnnotations
        )
        return try SetlistSharingService.writeBundle(manifest: manifest, files: files)
    }

    struct ImportedSetlistResult {
        let setlistURL: URL
        let scoresFolderURL: URL
        let preview: SetlistSharingService.Preview
    }

    /// Imports to a new, uniquely named local copy. Score files, annotation copies,
    /// and the Setlist document are staged first; failure rolls back staged data.
    func importSetlistBundle(from bundleURL: URL) throws -> ImportedSetlistResult {
        let decoded = try SetlistSharingService.readBundle(from: bundleURL)
        let manifest = decoded.manifest
        let localSetlistID = UUID().uuidString
        let importToken = UUID().uuidString
        let safeName = SetlistSharingService.safeFilename(manifest.setlistName)
        let orderedTracks = manifest.tracks.sorted { $0.sequence < $1.sequence }
        // A repeated Setlist track that points to the same Library Score ID
        // stores one physical score file. Tracks without a Library Score ID are
        // distinct imports, matching the de-duplication behavior below.
        var seenSourceScoreIDs = Set<String>()
        var requiredScoreFileCount = 0
        for (index, track) in orderedTracks.enumerated() {
            let key = track.libraryScoreID.map { "library:\($0)" } ?? "track:\(index)"
            if seenSourceScoreIDs.insert(key).inserted { requiredScoreFileCount += 1 }
        }
        let reservedScoreSlots = try scoreLibraryStore.reserveExactScoreSlots(requiredScoreFileCount)
        defer { scoreLibraryStore.releaseScoreSlots(reservedScoreSlots) }

        let sharedRoot = scoreRootURL.appendingPathComponent("Shared Setlists", isDirectory: true)
        let stagingScores = sharedRoot.appendingPathComponent(".importing-\(importToken)", isDirectory: true)
        // Keep the visible folder name clean. Repeated imports of the same
        // Setlist receive a numeric suffix instead of exposing an internal ID.
        let finalScores = uniqueDirectoryURL(named: safeName, in: sharedRoot)
        let applicationSupportRoot = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let appSupport = applicationSupportRoot.appendingPathComponent("LeaderSharedAnnotations", isDirectory: true)
        let stagingAnnotations = appSupport.appendingPathComponent(".importing-\(importToken)", isDirectory: true)
        let finalAnnotations = appSupport.appendingPathComponent(localSetlistID, isDirectory: true)
        let settingsRoot = applicationSupportRoot.appendingPathComponent("ScoreImageAdjustments", isDirectory: true)
        let stagingSettings = settingsRoot.appendingPathComponent(".importing-\(importToken)", isDirectory: true)
        let destinationFolder = sharedSetlistsURL

        var didMoveScores = false
        var didMoveAnnotations = false
        var movedSettingURLs: [URL] = []
        do {
            try fileManager.createDirectory(at: stagingScores.appendingPathComponent("Scores", isDirectory: true), withIntermediateDirectories: true)
            var importedURLs: [URL] = []
            var relativePaths: [String] = []
            var legacyOffsets: [String: Int] = [:]
            var relativeOffsets: [String: Int] = [:]
            var importedFilenames: Set<String> = []
            var importedBySourceScoreID: [String: (url: URL, sha256: String)] = [:]
            for track in orderedTracks {
                guard let data = decoded.files[track.filePath] else {
                    throw SetlistSharingService.BundleError.missingScore(track.displayName)
                }
                let ext = track.fileType.lowercased()
                let destinationURL: URL
                if let sourceScoreID = track.libraryScoreID,
                   let existing = importedBySourceScoreID[sourceScoreID] {
                    guard existing.sha256 == track.sha256 else {
                        throw SetlistSharingService.BundleError.invalidBundle("The same Library Score ID refers to different score contents.")
                    }
                    // Multiple Setlist tracks can point to one physical Score file.
                    // Their Track IDs, keys and handwriting remain independent.
                    destinationURL = existing.url
                } else {
                    let requestedBase = SetlistSharingService.safeFilename(track.displayName)
                    var safeBase = requestedBase
                    var duplicateNumber = 2
                    while importedFilenames.contains("\(safeBase).\(ext)".lowercased()) {
                        safeBase = "\(requestedBase) (\(duplicateNumber))"
                        duplicateNumber += 1
                    }
                    let fileName = "\(safeBase).\(ext)"
                    importedFilenames.insert(fileName.lowercased())
                    let stagingDestination = stagingScores.appendingPathComponent("Scores", isDirectory: true).appendingPathComponent(fileName)
                    try data.write(to: stagingDestination, options: .atomic)
                    destinationURL = finalScores.appendingPathComponent("Scores", isDirectory: true).appendingPathComponent(fileName)
                    if let sourceScoreID = track.libraryScoreID {
                        importedBySourceScoreID[sourceScoreID] = (destinationURL, track.sha256)
                    }
                }
                importedURLs.append(destinationURL)
                let stableReference = persistentReference(for: destinationURL)
                relativePaths.append(stableReference)
                relativeOffsets[stableReference] = max(-11, min(11, track.savedTranspositionSemitones))
                legacyOffsets[destinationURL.path] = max(-11, min(11, track.savedTranspositionSemitones))

                if let displaySettings = track.displaySettings {
                    try fileManager.createDirectory(at: stagingSettings, withIntermediateDirectories: true)
                    let key = setlistTrackSettingsKey(setlistID: localSetlistID, scoreID: track.scoreID)
                    let settingsData = try JSONEncoder().encode(displaySettings)
                    try settingsData.write(to: stagingSettings.appendingPathComponent("\(key).json"), options: .atomic)
                }
            }

            if !manifest.annotations.isEmpty {
                try fileManager.createDirectory(at: stagingAnnotations, withIntermediateDirectories: true)
                let checksums = Dictionary(uniqueKeysWithValues: orderedTracks.map { ($0.scoreID, $0.sha256) })
                let index = SetlistSharingService.SharedAnnotationIndex(schemaVersion: 1, scoreChecksums: checksums)
                let indexData = try JSONEncoder().encode(index)
                try indexData.write(to: stagingAnnotations.appendingPathComponent("index.json"), options: .atomic)
                for annotation in manifest.annotations {
                    guard let data = decoded.files[annotation.filePath] else {
                        throw SetlistSharingService.BundleError.invalidBundle("A leader annotation file is missing.")
                    }
                    let scoreDirectory = stagingAnnotations.appendingPathComponent(annotation.scoreID, isDirectory: true)
                    try fileManager.createDirectory(at: scoreDirectory, withIntermediateDirectories: true)
                    try data.write(to: scoreDirectory.appendingPathComponent("page-\(annotation.page).png"), options: .atomic)
                }
                for editable in manifest.editableAnnotations ?? [] {
                    guard let portableData = decoded.files[editable.portableFilePath] else {
                        throw SetlistSharingService.BundleError.invalidBundle("The portable handwriting file is missing.")
                    }
                    let scoreDirectory = stagingAnnotations.appendingPathComponent(editable.scoreID, isDirectory: true)
                    try fileManager.createDirectory(at: scoreDirectory, withIntermediateDirectories: true)
                    try portableData.write(to: scoreDirectory.appendingPathComponent("page-\(editable.page).strokes.json"), options: .atomic)
                    if let nativePath = editable.nativeFilePath, let nativeData = decoded.files[nativePath] {
                        try nativeData.write(to: scoreDirectory.appendingPathComponent("page-\(editable.page).drawing"), options: .atomic)
                    }
                    if let backgroundPath = editable.backgroundFilePath, let backgroundData = decoded.files[backgroundPath] {
                        try backgroundData.write(to: scoreDirectory.appendingPathComponent("page-\(editable.page).background.png"), options: .atomic)
                    }
                }
            }

            try fileManager.createDirectory(at: sharedRoot, withIntermediateDirectories: true)
            guard !fileManager.fileExists(atPath: finalScores.path) else { throw SetlistSharingService.BundleError.couldNotWrite }
            try fileManager.moveItem(at: stagingScores, to: finalScores)
            didMoveScores = true
            if !manifest.annotations.isEmpty {
                try fileManager.createDirectory(at: appSupport, withIntermediateDirectories: true)
                guard !fileManager.fileExists(atPath: finalAnnotations.path) else { throw SetlistSharingService.BundleError.couldNotWrite }
                try fileManager.moveItem(at: stagingAnnotations, to: finalAnnotations)
                didMoveAnnotations = true
            }

            if fileManager.fileExists(atPath: stagingSettings.path) {
                try fileManager.createDirectory(at: settingsRoot, withIntermediateDirectories: true)
                let settingFiles = try fileManager.contentsOfDirectory(at: stagingSettings, includingPropertiesForKeys: nil)
                for stagedFile in settingFiles {
                    let destination = settingsRoot.appendingPathComponent(stagedFile.lastPathComponent)
                    guard !fileManager.fileExists(atPath: destination.path) else { throw SetlistSharingService.BundleError.couldNotWrite }
                    try fileManager.moveItem(at: stagedFile, to: destination)
                    movedSettingURLs.append(destination)
                }
                try? fileManager.removeItem(at: stagingSettings)
            }

            let importedTrackIDs = orderedTracks.map(\.scoreID)
            let importedLibraryScoreIDs = importedURLs.map {
                LibraryMetadataStore.shared.ensureScoreID(for: $0, scoreRootURL: scoreRootURL)
            }
            var importedTrackOffsets: [String: Int] = [:]
            for (track, trackID) in zip(orderedTracks, importedTrackIDs) {
                importedTrackOffsets[trackID] = max(-11, min(11, track.savedTranspositionSemitones))
            }
            let document = SetlistDocument(
                name: uniqueImportedSetlistName(safeName, in: destinationFolder),
                scorePaths: importedURLs.map { $0.path },
                setlistID: localSetlistID,
                savedTranspositions: legacyOffsets,
                scoreReferenceVersion: 2,
                scoreRelativePaths: relativePaths,
                relativeSavedTranspositions: relativeOffsets,
                trackIDs: importedTrackIDs,
                scoreIDs: importedTrackIDs,
                libraryScoreIDs: importedLibraryScoreIDs,
                trackTranspositions: importedTrackOffsets,
                ownerLibraryID: manifest.ownerLibraryID,
                mode: .sharedSnapshot,
                structureRevision: 1,
                sourceSetlistID: manifest.sourceSetlistID
            )
            let setlistURL = uniqueSetlistDocumentURL(for: document.name, in: destinationFolder, excluding: nil)
            let setlistData = try JSONEncoder().encode(document)
            try setlistData.write(to: setlistURL, options: .atomic)
            metadataForSetlist(document, at: setlistURL)
            // A hidden identity marker links this score-side folder to its Setlist
            // document even if the user later renames the Setlist or its folder.
            let folderMarker = SharedSetlistFolderMarker(
                setlistID: localSetlistID,
                setlistName: document.name,
                sourceSetlistID: manifest.sourceSetlistID
            )
            let markerData = try JSONEncoder().encode(folderMarker)
            try markerData.write(
                to: finalScores.appendingPathComponent(".meloscore-setlist.json"),
                options: .atomic
            )
            if fileManager.fileExists(atPath: finalAnnotations.path) {
                for annotation in manifest.annotations {
                    guard let trackIndex = orderedTracks.firstIndex(where: { $0.scoreID == annotation.scoreID }),
                          importedLibraryScoreIDs.indices.contains(trackIndex) else { continue }
                    let annotationURL = finalAnnotations
                        .appendingPathComponent(annotation.scoreID, isDirectory: true)
                        .appendingPathComponent("page-\(annotation.page).png")
                    _ = LibraryMetadataStore.shared.ensureAnnotationID(
                        scoreID: importedLibraryScoreIDs[trackIndex],
                        setlistID: localSetlistID,
                        trackID: annotation.scoreID,
                        pageNumber: annotation.page,
                        layer: .shared,
                        fileURL: annotationURL
                    )
                }
                for editable in manifest.editableAnnotations ?? [] {
                    guard let trackIndex = orderedTracks.firstIndex(where: { $0.scoreID == editable.scoreID }),
                          importedLibraryScoreIDs.indices.contains(trackIndex) else { continue }
                    let annotationURL = finalAnnotations
                        .appendingPathComponent(editable.scoreID, isDirectory: true)
                        .appendingPathComponent("page-\(editable.page).drawing")
                    let fallbackURL = finalAnnotations
                        .appendingPathComponent(editable.scoreID, isDirectory: true)
                        .appendingPathComponent("page-\(editable.page).strokes.json")
                    _ = LibraryMetadataStore.shared.ensureAnnotationID(
                        scoreID: importedLibraryScoreIDs[trackIndex],
                        setlistID: localSetlistID,
                        trackID: editable.scoreID,
                        pageNumber: editable.page,
                        layer: .shared,
                        fileURL: fileManager.fileExists(atPath: annotationURL.path) ? annotationURL : fallbackURL
                    )
                }
            }
            refresh()
            return ImportedSetlistResult(
                setlistURL: setlistURL,
                scoresFolderURL: finalScores,
                preview: decoded.preview
            )
        } catch {
            try? fileManager.removeItem(at: stagingScores)
            try? fileManager.removeItem(at: stagingAnnotations)
            try? fileManager.removeItem(at: stagingSettings)
            for settingURL in movedSettingURLs { try? fileManager.removeItem(at: settingURL) }
            if didMoveScores { try? fileManager.removeItem(at: finalScores) }
            if didMoveAnnotations { try? fileManager.removeItem(at: finalAnnotations) }
            throw error
        }
    }

    /// Returns a child directory whose visible name is the Setlist name. A
    /// numeric suffix is used only when the same Setlist name was imported before.
    private func uniqueDirectoryURL(named rawName: String, in parent: URL) -> URL {
        let baseName = rawName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "Shared Setlist"
            : rawName
        let existingVisibleNames = ((try? fileManager.contentsOfDirectory(
            at: parent,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        )) ?? []).compactMap { url -> String? in
            guard (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true else { return nil }
            return FolderNode.displayName(for: url)
        }

        var number = 1
        while true {
            let candidateName = number == 1 ? baseName : "\(baseName) (\(number))"
            let candidate = parent.appendingPathComponent(candidateName, isDirectory: true)
            let visibleNameExists = existingVisibleNames.contains {
                $0.localizedCaseInsensitiveCompare(candidateName) == .orderedSame
            }
            guard fileManager.fileExists(atPath: candidate.path) || visibleNameExists else { return candidate }
            number += 1
        }
    }

    func sharedHandwritingPages(setlistID: String, scoreID: String, scoreURL: URL) -> [Int: SetlistSharingService.SharedHandwritingPagePayload] {
        let setlistDirectory = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("LeaderSharedAnnotations", isDirectory: true)
            .appendingPathComponent(setlistID, isDirectory: true)
        let scoreDirectory = setlistDirectory.appendingPathComponent(scoreID, isDirectory: true)
        let indexURL = setlistDirectory.appendingPathComponent("index.json")
        guard let indexData = try? Data(contentsOf: indexURL),
              let index = try? JSONDecoder().decode(SetlistSharingService.SharedAnnotationIndex.self, from: indexData),
              let expectedChecksum = index.scoreChecksums[scoreID],
              sharedScoreMatchesChecksum(scoreURL, expectedChecksum: expectedChecksum) else { return [:] }

        let urls = (try? fileManager.contentsOfDirectory(at: scoreDirectory, includingPropertiesForKeys: nil)) ?? []
        var pageNumbers = Set<Int>()
        for url in urls {
            let stem = url.lastPathComponent
            guard stem.hasPrefix("page-"),
                  let pageToken = stem.dropFirst(5).split(separator: ".", maxSplits: 1).first,
                  let page = Int(pageToken), page > 0 else { continue }
            pageNumbers.insert(page)
        }
        var result: [Int: SetlistSharingService.SharedHandwritingPagePayload] = [:]
        for page in pageNumbers {
            let base = scoreDirectory.appendingPathComponent("page-\(page)")
            let payload = SetlistSharingService.SharedHandwritingPagePayload(
                drawingData: try? Data(contentsOf: base.appendingPathExtension("drawing")),
                portableDrawingData: try? Data(contentsOf: base.appendingPathExtension("strokes.json")),
                pngData: try? Data(contentsOf: base.appendingPathExtension("png")),
                backgroundPNGData: try? Data(contentsOf: base.appendingPathExtension("background.png"))
            )
            if payload.drawingData != nil || payload.portableDrawingData != nil || payload.pngData != nil || payload.backgroundPNGData != nil {
                result[page] = payload
            }
        }
        return result
    }


    /// Verify an imported score against its shared-annotation index once per
    /// file version. The file size and modification date invalidate the cache
    /// if the score is replaced, while avoiding a full-file SHA-256 on every
    /// Setlist track transition.
    private func sharedScoreMatchesChecksum(_ scoreURL: URL, expectedChecksum: String) -> Bool {
        guard let attributes = try? fileManager.attributesOfItem(atPath: scoreURL.path),
              let size = attributes[.size] as? NSNumber,
              let modified = attributes[.modificationDate] as? Date else { return false }
        let cacheKey = "\(scoreURL.standardizedFileURL.path)|\(size.stringValue)|\(modified.timeIntervalSince1970)"
        if let cached = sharedScoreChecksumCache[cacheKey] {
            return cached == expectedChecksum
        }
        guard let scoreData = try? Data(contentsOf: scoreURL, options: [.mappedIfSafe]) else { return false }
        let checksum = SetlistSharingService.sha256(scoreData)
        if sharedScoreChecksumCache.count > 512 {
            sharedScoreChecksumCache.removeAll(keepingCapacity: true)
        }
        sharedScoreChecksumCache[cacheKey] = checksum
        return checksum == expectedChecksum
    }

    func hasLeaderSharedAnnotations(setlistID: String, scoreID: String) -> Bool {
        let directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("LeaderSharedAnnotations", isDirectory: true)
            .appendingPathComponent(setlistID, isDirectory: true)
            .appendingPathComponent(scoreID, isDirectory: true)
        return (try? fileManager.contentsOfDirectory(atPath: directory.path).contains(where: {
            ["png", "drawing", "json"].contains(URL(fileURLWithPath: $0).pathExtension.lowercased())
        })) ?? false
    }

    func deleteLeaderSharedAnnotations(setlistID: String, scoreID: String) {
        let directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("LeaderSharedAnnotations", isDirectory: true)
            .appendingPathComponent(setlistID, isDirectory: true)
            .appendingPathComponent(scoreID, isDirectory: true)
        try? fileManager.removeItem(at: directory)
    }

    private func setlistTrackSettingsKey(setlistID: String, scoreID: String) -> String {
        let identity = "setlist:\(setlistID)|score-id:\(scoreID)"
        return SHA256.hash(data: Data(identity.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    private func savedDisplaySettings(for setlistID: String, scoreID: String, scoreURL: URL) -> SetlistSharingService.DisplaySettings? {
        let settingsDirectory = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ScoreImageAdjustments", isDirectory: true)
        let currentURL = settingsDirectory.appendingPathComponent("\(setlistTrackSettingsKey(setlistID: setlistID, scoreID: scoreID)).json")
        if let data = try? Data(contentsOf: currentURL),
           let settings = try? JSONDecoder().decode(SetlistSharingService.DisplaySettings.self, from: data) {
            return settings
        }

        // Build 69 keyed image adjustments by Setlist ID plus file path. Read
        // that legacy key too, so sharing still includes settings even before
        // the score has been opened and migrated on this device.
        let legacyIdentity = "setlist:\(setlistID)|score:\(scoreURL.standardizedFileURL.path)"
        let legacyKey = SHA256.hash(data: Data(legacyIdentity.utf8)).map { String(format: "%02x", $0) }.joined()
        let legacyURL = settingsDirectory.appendingPathComponent("\(legacyKey).json")
        guard let data = try? Data(contentsOf: legacyURL) else { return nil }
        return try? JSONDecoder().decode(SetlistSharingService.DisplaySettings.self, from: data)
    }

    /// Per-occurrence identity. Old scoreIDs were already used as the handwriting
    /// namespace, so they are promoted to trackIDs without changing existing notes.
    private func ensuredTrackIDs(for document: SetlistDocument) -> [String] {
        let candidates = document.trackIDs ?? document.scoreIDs ?? []
        var used = Set<String>()
        return document.scorePaths.indices.map { index in
            if let candidate = candidates[safe: index],
               UUID(uuidString: candidate) != nil,
               used.insert(candidate).inserted {
                return candidate
            }
            let identifier = UUID().uuidString
            used.insert(identifier)
            return identifier
        }
    }

    /// Compatibility alias. The old sharing manifest field scoreID identifies a
    /// Setlist track occurrence, not the underlying Library-wide score file.
    private func ensuredScoreIDs(for document: SetlistDocument) -> [String] {
        ensuredTrackIDs(for: document)
    }

    private func ensuredLibraryScoreIDs(for document: SetlistDocument, scoreURLs: [URL]) -> [String] {
        let existing = document.libraryScoreIDs ?? []
        return scoreURLs.enumerated().map { index, url in
            if fileManager.fileExists(atPath: url.path),
               url.standardizedFileURL.path.hasPrefix(scoreRootURL.standardizedFileURL.path + "/") {
                return LibraryMetadataStore.shared.ensureScoreID(for: url, scoreRootURL: scoreRootURL)
            }
            if let identifier = existing[safe: index], UUID(uuidString: identifier) != nil {
                return identifier
            }
            return UUID().uuidString
        }
    }

    private func metadataForSetlist(_ document: SetlistDocument, at url: URL) {
        guard let setlistID = document.setlistID else { return }
        let tracks = ensuredTrackIDs(for: document)
        let urls = setlistScoreURLs(for: url)
        let globalScoreIDs = ensuredLibraryScoreIDs(for: document, scoreURLs: urls)
        LibraryMetadataStore.shared.upsertSetlist(
            id: setlistID,
            ownerLibraryID: document.ownerLibraryID,
            name: document.name,
            mode: document.mode ?? .personal,
            sourceSetlistID: document.sourceSetlistID,
            structureRevision: document.structureRevision ?? 1,
            url: url,
            rootURL: rootURL
        )
        LibraryMetadataStore.shared.syncTracks(
            setlistID: setlistID,
            trackIDs: tracks,
            scoreIDs: globalScoreIDs,
            transpositions: document.trackTranspositions ?? [:]
        )
    }

    /// Additively migrates the current file-based library into Core Data. JSON
    /// Setlists remain portable documents; Core Data is the authoritative local
    /// index for permanent IDs, ownership, modes and relationships.
    private func reconcileCoreDataMetadata() {
        let metadata = LibraryMetadataStore.shared
        _ = metadata.ensureFolderID(for: rootURL, domain: .setlists, rootURL: rootURL)
        guard let enumerator = fileManager.enumerator(
            at: rootURL,
            includingPropertiesForKeys: [.isDirectoryKey, .isRegularFileKey],
            options: []
        ) else { return }

        for case let item as URL in enumerator {
            let values = try? item.resourceValues(forKeys: [.isDirectoryKey, .isRegularFileKey])
            if values?.isDirectory == true {
                _ = metadata.ensureFolderID(for: item, domain: .setlists, rootURL: rootURL)
                continue
            }
            guard item.pathExtension.lowercased() == setlistExtension,
                  var document = readSetlist(at: item) else { continue }

            let setlistID = document.setlistID.flatMap { UUID(uuidString: $0) != nil ? $0 : nil } ?? UUID().uuidString
            let trackIDs = ensuredTrackIDs(for: document)
            let scoreURLs = document.scorePaths.enumerated().map { index, legacyPath in
                let reference = storedReference(at: index, in: document)
                return resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
            }
            let globalIDs = ensuredLibraryScoreIDs(for: document, scoreURLs: scoreURLs)
            let mode = document.mode ?? .personal
            let ownerID = document.ownerLibraryID ?? (mode == .sharedSnapshot ? nil : metadata.libraryID)
            var trackOffsets = document.trackTranspositions ?? [:]
            for index in trackIDs.indices {
                let trackID = trackIDs[index]
                if trackOffsets[trackID] == nil, scoreURLs.indices.contains(index) {
                    let legacyPath = document.scorePaths[index]
                    let reference = storedReference(at: index, in: document)
                    trackOffsets[trackID] = transpositionOffset(
                        for: scoreURLs[index],
                        reference: reference,
                        legacyPath: legacyPath,
                        in: document
                    )
                }
            }
            trackOffsets = trackOffsets.filter { Set(trackIDs).contains($0.key) }

            let changed = document.setlistID != setlistID
                || document.trackIDs != trackIDs
                || document.scoreIDs != trackIDs
                || document.libraryScoreIDs != globalIDs
                || document.ownerLibraryID != ownerID
                || document.mode != mode
                || document.structureRevision == nil
                || document.trackTranspositions != trackOffsets
            document.setlistID = setlistID
            document.trackIDs = trackIDs
            document.scoreIDs = trackIDs
            document.libraryScoreIDs = globalIDs
            document.ownerLibraryID = ownerID
            document.mode = mode
            document.structureRevision = max(1, document.structureRevision ?? 1)
            document.trackTranspositions = trackOffsets

            if changed, let data = try? JSONEncoder().encode(document) {
                try? data.write(to: item, options: .atomic)
            }
            metadataForSetlist(document, at: item)
        }
    }

    private func canEdit(document: SetlistDocument) -> Bool {
        let mode = document.mode ?? .personal
        guard mode != .sharedSnapshot else { return false }
        let ownerID = document.ownerLibraryID ?? LibraryMetadataStore.shared.libraryID
        return ownerID == LibraryMetadataStore.shared.libraryID
    }

    private func uniqueImportedSetlistName(_ proposedName: String, in folder: URL) -> String {
        let base = proposedName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Shared Setlist" : proposedName
        var candidate = base
        var suffix = 2
        while fileManager.fileExists(atPath: folder.appendingPathComponent("\(candidate).setlist").path) {
            candidate = "\(base) (\(suffix))"
            suffix += 1
        }
        return candidate
    }

    func setlistScoreURLs(for url: URL) -> [URL] {
        guard let document = readSetlist(at: url.standardizedFileURL) else { return [] }
        return document.scorePaths.enumerated().map { index, legacyPath in
            let reference = storedReference(at: index, in: document)
            return resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
        }
    }

    /// Loads all information required by the reader from one Setlist JSON
    /// decode. Older documents receive their stable Setlist/Score IDs in one
    /// additive write, rather than repeated reads and writes while the view is
    /// being recomputed.
    func readerSnapshot(for setlistURL: URL) -> SetlistReaderSnapshot? {
        let url = setlistURL.standardizedFileURL
        guard var document = readSetlist(at: url) else { return nil }

        let setlistID = document.setlistID.flatMap { $0.isEmpty ? nil : $0 } ?? UUID().uuidString
        let trackIDs = ensuredTrackIDs(for: document)
        var tracks: [SetlistReaderTrack] = []
        var resolvedURLs: [URL] = []
        for index in document.scorePaths.indices {
            let legacyPath = document.scorePaths[index]
            let reference = storedReference(at: index, in: document)
            resolvedURLs.append(resolveScoreReference(reference, fallbackAbsolutePath: legacyPath).standardizedFileURL)
        }
        let libraryScoreIDs = ensuredLibraryScoreIDs(for: document, scoreURLs: resolvedURLs)
        var trackOffsets = document.trackTranspositions ?? [:]
        for index in trackIDs.indices where trackOffsets[trackIDs[index]] == nil {
            guard resolvedURLs.indices.contains(index) else { continue }
            trackOffsets[trackIDs[index]] = transpositionOffset(
                for: resolvedURLs[index],
                reference: storedReference(at: index, in: document),
                legacyPath: document.scorePaths[index],
                in: document
            )
        }

        let needsSave = document.setlistID != setlistID
            || document.trackIDs != trackIDs
            || document.scoreIDs != trackIDs
            || document.libraryScoreIDs != libraryScoreIDs
            || document.ownerLibraryID == nil
            || document.mode == nil
            || document.structureRevision == nil
            || document.trackTranspositions != trackOffsets
        document.setlistID = setlistID
        document.trackIDs = trackIDs
        document.scoreIDs = trackIDs
        document.libraryScoreIDs = libraryScoreIDs
        if document.ownerLibraryID == nil, (document.mode ?? .personal) != .sharedSnapshot {
            document.ownerLibraryID = LibraryMetadataStore.shared.libraryID
        }
        if document.mode == nil { document.mode = .personal }
        if document.structureRevision == nil { document.structureRevision = 1 }
        document.trackTranspositions = trackOffsets
        if needsSave, !isInSharedSetlists(url), let data = try? JSONEncoder().encode(document) {
            do {
                try data.write(to: url, options: .atomic)
                setlistContentRevision &+= 1
            } catch {
                print("Could not save Setlist reader identities: \(error.localizedDescription)")
            }
        }
        metadataForSetlist(document, at: url)

        tracks.reserveCapacity(document.scorePaths.count)
        for index in document.scorePaths.indices {
            let scoreURL = resolvedURLs[index]
            guard fileManager.fileExists(atPath: scoreURL.path),
                  trackIDs.indices.contains(index), libraryScoreIDs.indices.contains(index) else { continue }
            tracks.append(SetlistReaderTrack(
                setlistIndex: index,
                url: scoreURL,
                savedTransposition: trackOffsets[trackIDs[index]] ?? 0,
                trackID: trackIDs[index],
                scoreID: libraryScoreIDs[index]
            ))
        }
        return SetlistReaderSnapshot(setlistID: setlistID, tracks: tracks)
    }

    func setlistIdentity(for setlistURL: URL) -> String {
        let url = setlistURL.standardizedFileURL
        guard var document = readSetlist(at: url) else { return url.path }
        if let identifier = document.setlistID, !identifier.isEmpty { return identifier }
        if isInSharedSetlists(url) { return url.path }
        let identifier = UUID().uuidString
        document.setlistID = identifier
        do {
            let data = try JSONEncoder().encode(document)
            try data.write(to: url, options: .atomic)
            setlistContentRevision &+= 1
        } catch {
            print("Could not save Setlist identifier: \(error.localizedDescription)")
            return url.path
        }
        return identifier
    }

    func savedTransposition(for scoreURL: URL, in setlistURL: URL) -> Int {
        guard let document = readSetlist(at: setlistURL.standardizedFileURL) else { return 0 }
        let target = scoreURL.standardizedFileURL
        let canonical = persistentReference(for: target)
        if let value = document.relativeSavedTranspositions?[canonical] { return value }

        for (index, legacyPath) in document.scorePaths.enumerated() {
            let reference = storedReference(at: index, in: document)
            let resolved = resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
            guard resolved.standardizedFileURL == target else { continue }
            if let value = document.relativeSavedTranspositions?[reference] { return value }
            if let value = document.savedTranspositions?[legacyPath] { return value }
            if let value = document.savedTranspositions?[target.path] { return value }
        }
        return 0
    }

    func updateSavedTransposition(_ semitones: Int, for scoreURL: URL, in setlistURL: URL) {
        let url = setlistURL.standardizedFileURL
        guard !isInSharedSetlists(url),
              var document = readSetlist(at: url), canEdit(document: document) else { return }
        let target = scoreURL.standardizedFileURL
        guard let index = document.scorePaths.indices.first(where: { index in
            let reference = storedReference(at: index, in: document)
            return resolveScoreReference(reference, fallbackAbsolutePath: document.scorePaths[index]).standardizedFileURL == target
        }) else { return }

        let value = max(-11, min(11, semitones))
        let stableKey = persistentReference(for: target)
        var relativeOffsets = document.relativeSavedTranspositions ?? migratedTranspositions(from: document)
        relativeOffsets[stableKey] = value
        document.relativeSavedTranspositions = relativeOffsets

        var legacyOffsets = document.savedTranspositions ?? [:]
        legacyOffsets[target.path] = value
        legacyOffsets[document.scorePaths[index]] = value
        document.savedTranspositions = legacyOffsets
        document.scoreReferenceVersion = 2
        if document.scoreRelativePaths == nil {
            document.scoreRelativePaths = document.scorePaths.enumerated().map { i, legacy in
                persistentReference(for: resolveScoreReference(legacy, fallbackAbsolutePath: legacy))
            }
        }
        do {
            let data = try JSONEncoder().encode(document)
            try data.write(to: url, options: .atomic)
            setlistContentRevision &+= 1
        } catch {
            print("Could not save Setlist key for \(scoreURL.lastPathComponent): \(error.localizedDescription)")
        }
    }

    /// Stores key changes against a Setlist occurrence, not the source file.
    /// This permits the same score to appear multiple times with different keys.
    func updateSavedTransposition(_ semitones: Int, trackID: String, in setlistURL: URL) {
        let url = setlistURL.standardizedFileURL
        guard !isInSharedSetlists(url),
              var document = readSetlist(at: url), canEdit(document: document) else { return }
        let trackIDs = ensuredTrackIDs(for: document)
        guard let index = trackIDs.firstIndex(of: trackID), document.scorePaths.indices.contains(index) else { return }
        let value = max(-11, min(11, semitones))
        var trackOffsets = document.trackTranspositions ?? [:]
        trackOffsets[trackID] = value
        document.trackIDs = trackIDs
        document.scoreIDs = trackIDs
        document.trackTranspositions = trackOffsets
        let reference = storedReference(at: index, in: document)
        var relativeOffsets = document.relativeSavedTranspositions ?? migratedTranspositions(from: document)
        relativeOffsets[reference] = value
        document.relativeSavedTranspositions = relativeOffsets
        let legacyPath = document.scorePaths[index]
        var legacyOffsets = document.savedTranspositions ?? [:]
        legacyOffsets[legacyPath] = value
        legacyOffsets[resolveScoreReference(reference, fallbackAbsolutePath: legacyPath).path] = value
        document.savedTranspositions = legacyOffsets
        do {
            try JSONEncoder().encode(document).write(to: url, options: .atomic)
            metadataForSetlist(document, at: url)
            setlistContentRevision &+= 1
        } catch {
            print("Could not save Setlist track key: \(error.localizedDescription)")
        }
    }

    func originalKeySemitones(for scoreURL: URL) -> Int? {
        scoreMetadata(for: scoreURL.standardizedFileURL).0
    }

    func trackSummaries(for setlistURL: URL) -> [SetlistTrackSummary] {
        guard let document = readSetlist(at: setlistURL.standardizedFileURL) else { return [] }
        return document.scorePaths.enumerated().map { index, legacyPath in
            let reference = storedReference(at: index, in: document)
            let url = resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
            let isAvailable = fileManager.fileExists(atPath: url.path)
            let ext = url.pathExtension.lowercased()
            let metadata: (Int?, Int?)
            if isAvailable && (ext == "mscz" || ext == "mscx") {
                metadata = scoreMetadata(for: url)
            } else {
                metadata = (nil, nil)
            }
            let trackID = ensuredTrackIDs(for: document)[safe: index]
            let offset = trackID.flatMap { document.trackTranspositions?[$0] }
                ?? transpositionOffset(for: url, reference: reference, legacyPath: legacyPath, in: document)
            let originalKey = metadata.0.map { Self.keyName(for: $0) }
            let savedKey = metadata.0.map { Self.transposedKeyName($0, by: offset) }
            return SetlistTrackSummary(
                index: index + 1,
                url: url,
                isAvailable: isAvailable,
                originalKey: originalKey,
                savedKey: savedKey,
                bpm: metadata.1
            )
        }
    }

    private func storedReference(at index: Int, in document: SetlistDocument) -> String {
        if let references = document.scoreRelativePaths, references.indices.contains(index) {
            return references[index]
        }
        return document.scorePaths[index]
    }

    /// Converts a stored reference to a URL in the current app container.
    /// Older builds stored absolute sandbox URLs; extract the stable path below
    /// "MeloScore" when that old container URL no longer exists.
    private func resolveScoreReference(_ reference: String, fallbackAbsolutePath: String? = nil) -> URL {
        if reference.hasPrefix("/") {
            let absolute = URL(fileURLWithPath: reference).standardizedFileURL
            if fileManager.fileExists(atPath: absolute.path) { return absolute }
            if let relative = relativePathUnderScoreRoot(for: reference) {
                let candidate = resolveRelativeScorePath(relative)
                if fileManager.fileExists(atPath: candidate.path) { return candidate }
                return candidate
            }
            if let fallbackAbsolutePath, fallbackAbsolutePath != reference {
                return resolveScoreReference(fallbackAbsolutePath)
            }
            return absolute
        }

        let candidate = resolveRelativeScorePath(reference)
        if fileManager.fileExists(atPath: candidate.path) { return candidate }
        if let fallbackAbsolutePath {
            let fallback = URL(fileURLWithPath: fallbackAbsolutePath).standardizedFileURL
            if fileManager.fileExists(atPath: fallback.path) { return fallback }
            if let relative = relativePathUnderScoreRoot(for: fallbackAbsolutePath) {
                let fallbackCandidate = resolveRelativeScorePath(relative)
                if fileManager.fileExists(atPath: fallbackCandidate.path) { return fallbackCandidate }
            }
        }
        return candidate
    }

    private func resolveRelativeScorePath(_ relativePath: String) -> URL {
        let relativeURL = URL(fileURLWithPath: relativePath)
        let candidate = scoreRootURL.appendingPathComponent(relativeURL.path).standardizedFileURL
        let rootPath = scoreRootURL.standardizedFileURL.path
        guard candidate.path.hasPrefix(rootPath + "/") else { return scoreRootURL.appendingPathComponent(URL(fileURLWithPath: relativePath).lastPathComponent) }
        if fileManager.fileExists(atPath: candidate.path) { return candidate }

        // Build 23's Chinese filename repair renamed a small number of existing
        // files. If an older Setlist points to the pre-repair filename, try the
        // corrected spelling in the same folder before treating it as missing.
        let correctedName = ScoreDisplayName.correctedFilenameComponent(candidate.lastPathComponent)
        if correctedName != candidate.lastPathComponent {
            let corrected = candidate.deletingLastPathComponent().appendingPathComponent(correctedName).standardizedFileURL
            if fileManager.fileExists(atPath: corrected.path) { return corrected }
            let correctedBase = corrected.deletingPathExtension().lastPathComponent
            let correctedExtension = corrected.pathExtension
            var suffixedMatches: [URL] = []
            for suffix in 2...9999 {
                let name = correctedExtension.isEmpty
                    ? "\(correctedBase) \(suffix)"
                    : "\(correctedBase) \(suffix).\(correctedExtension)"
                let possible = corrected.deletingLastPathComponent().appendingPathComponent(name).standardizedFileURL
                if fileManager.fileExists(atPath: possible.path) { suffixedMatches.append(possible) }
                if suffixedMatches.count > 1 { break }
            }
            if suffixedMatches.count == 1 { return suffixedMatches[0] }
        }

        // If a file was moved into another MeloScore folder, recover only when
        // the filename match is unique; never guess between duplicate names.
        let wantedNames = Set([candidate.lastPathComponent, correctedName].map(Self.normalizedFilename))
        var matches: [URL] = []
        if let enumerator = fileManager.enumerator(at: scoreRootURL, includingPropertiesForKeys: [.isDirectoryKey], options: [.skipsHiddenFiles]) {
            for case let item as URL in enumerator where supportedScoreExtensions.contains(item.pathExtension.lowercased()) {
                let actualName = Self.normalizedFilename(item.lastPathComponent)
                let correctedActual = Self.normalizedFilename(ScoreDisplayName.correctedFilenameComponent(item.lastPathComponent))
                if wantedNames.contains(actualName) || wantedNames.contains(correctedActual) {
                    matches.append(item.standardizedFileURL)
                    if matches.count > 1 { break }
                }
            }
        }
        if matches.count == 1 { return matches[0] }
        return correctedName == candidate.lastPathComponent
            ? candidate
            : candidate.deletingLastPathComponent().appendingPathComponent(correctedName).standardizedFileURL
    }

    private func relativePathUnderScoreRoot(for absolutePath: String) -> String? {
        let components = URL(fileURLWithPath: absolutePath).standardizedFileURL.pathComponents
        guard let rootIndex = components.lastIndex(of: scoreRootURL.lastPathComponent), rootIndex + 1 < components.count else { return nil }
        return components[(rootIndex + 1)...].joined(separator: "/")
    }

    /// New references are relative to the MeloScore library. External legacy
    /// references remain absolute because the app does not own their storage.
    private func persistentReference(for url: URL) -> String {
        let normalized = url.standardizedFileURL
        let rootPath = scoreRootURL.standardizedFileURL.path
        if normalized.path.hasPrefix(rootPath + "/") {
            return String(normalized.path.dropFirst(rootPath.count + 1))
        }
        return normalized.path
    }

    private func migratedTranspositions(from document: SetlistDocument?) -> [String: Int] {
        guard let document else { return [:] }
        var result = document.relativeSavedTranspositions ?? [:]
        for (legacyPath, offset) in document.savedTranspositions ?? [:] {
            let resolved = resolveScoreReference(legacyPath)
            let stableKey = persistentReference(for: resolved)
            if result[stableKey] == nil { result[stableKey] = offset }
        }
        for (index, legacyPath) in document.scorePaths.enumerated() {
            let reference = storedReference(at: index, in: document)
            let resolved = resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
            let stableKey = persistentReference(for: resolved)
            if result[stableKey] == nil, let offset = document.savedTranspositions?[legacyPath] {
                result[stableKey] = offset
            }
        }
        return result
    }

    private func transpositionOffset(for url: URL, reference: String, legacyPath: String, in document: SetlistDocument) -> Int {
        let stableKey = persistentReference(for: url)
        return document.relativeSavedTranspositions?[stableKey]
            ?? document.relativeSavedTranspositions?[reference]
            ?? document.savedTranspositions?[legacyPath]
            ?? document.savedTranspositions?[url.standardizedFileURL.path]
            ?? 0
    }

    private static func normalizedFilename(_ name: String) -> String {
        name.precomposedStringWithCanonicalMapping.lowercased()
    }

    /// Upgrade all legacy setlist documents additively. The old absolute paths
    /// and old transposition keys are retained for backward compatibility while
    /// the new stable relative fields are added.
    private func migrateLegacySetlistReferences() {
        guard let enumerator = fileManager.enumerator(at: rootURL, includingPropertiesForKeys: [.isDirectoryKey], options: []) else { return }
        for case let item as URL in enumerator {
            if item.pathExtension.lowercased() == setlistExtension {
                guard var document = readSetlist(at: item) else { continue }
                let alreadyMigrated = document.scoreReferenceVersion == 2
                    && document.scoreRelativePaths?.count == document.scorePaths.count
                guard !alreadyMigrated else { continue }

                let resolvedURLs = document.scorePaths.enumerated().map { index, legacyPath in
                    let reference = storedReference(at: index, in: document)
                    return resolveScoreReference(reference, fallbackAbsolutePath: legacyPath)
                }
                let stablePaths = resolvedURLs.map { persistentReference(for: $0) }
                var offsets = migratedTranspositions(from: document)
                for stablePath in stablePaths where offsets[stablePath] == nil { offsets[stablePath] = 0 }
                let selectedKeys = Set(stablePaths)
                offsets = offsets.filter { selectedKeys.contains($0.key) }

                var compatibilityOffsets: [String: Int] = [:]
                for (currentURL, stablePath) in zip(resolvedURLs, stablePaths) {
                    compatibilityOffsets[currentURL.path] = offsets[stablePath] ?? 0
                }
                // Preserve legacy absolute offsets as a downgrade-safe fallback.
                for (key, value) in document.savedTranspositions ?? [:] where compatibilityOffsets[key] == nil {
                    compatibilityOffsets[key] = value
                }

                document.scoreReferenceVersion = 2
                document.scorePaths = resolvedURLs.map { $0.standardizedFileURL.path }
                document.scoreRelativePaths = stablePaths
                document.relativeSavedTranspositions = offsets
                document.savedTranspositions = compatibilityOffsets
                do {
                    let data = try JSONEncoder().encode(document)
                    try data.write(to: item, options: .atomic)
                } catch {
                    print("Could not migrate Setlist references in \(item.lastPathComponent): \(error.localizedDescription)")
                }
            } else if item.pathExtension.lowercased() == linkExtension,
                      var link = readLink(at: item), link.relativeSourcePath == nil {
                let resolved = resolveScoreReference(link.sourcePath)
                link.relativeSourcePath = persistentReference(for: resolved)
                do {
                    let data = try JSONEncoder().encode(link)
                    try data.write(to: item, options: .atomic)
                } catch {
                    print("Could not migrate score link in \(item.lastPathComponent): \(error.localizedDescription)")
                }
            }
        }
    }

    /// Keep persisted Setlist and loose-link references in sync with managed
    /// MeloScore rename/move operations. This is also used by the legacy CJK
    /// filename repair that runs before SetlistLibraryStore is initialised.
    static func remapPersistedReferences(from oldURL: URL, to newURL: URL) {
        let fileManager = FileManager.default
        let documents = fileManager.urls(for: .documentDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory(), isDirectory: true).appendingPathComponent("Documents", isDirectory: true)
        let setlistRoot = documents.appendingPathComponent("Setlist Library", isDirectory: true)
        let scoreRoot = documents.appendingPathComponent("MeloScore", isDirectory: true)
        guard let enumerator = fileManager.enumerator(at: setlistRoot, includingPropertiesForKeys: nil, options: []) else { return }
        let old = oldURL.standardizedFileURL
        let new = newURL.standardizedFileURL

        for case let item as URL in enumerator {
            let ext = item.pathExtension.lowercased()
            if ext == "setlist", var document = try? JSONDecoder().decode(SetlistDocument.self, from: Data(contentsOf: item)) {
                let oldReferences = document.scoreRelativePaths ?? document.scorePaths.map { legacy in
                    Self.persistentReference(for: Self.resolveStoredReference(legacy, scoreRoot: scoreRoot), scoreRoot: scoreRoot)
                }
                var newReferences = oldReferences
                var legacyPaths = document.scorePaths
                var relativeOffsets = document.relativeSavedTranspositions ?? [:]
                var compatibilityOffsets = document.savedTranspositions ?? [:]
                var changed = false

                for index in oldReferences.indices where index < legacyPaths.count {
                    let reference = oldReferences[index]
                    let resolved = Self.resolveStoredReference(reference, scoreRoot: scoreRoot)
                    guard let remapped = Self.remappedURL(resolved, from: old, to: new) else { continue }
                    let newReference = Self.persistentReference(for: remapped, scoreRoot: scoreRoot)
                    let oldLegacyPath = legacyPaths[index]
                    let offset = relativeOffsets[reference] ?? compatibilityOffsets[oldLegacyPath] ?? compatibilityOffsets[resolved.path]
                    newReferences[index] = newReference
                    legacyPaths[index] = remapped.path
                    if let offset {
                        relativeOffsets[newReference] = offset
                        compatibilityOffsets[remapped.path] = offset
                    }
                    changed = true
                }

                if changed {
                    document.scoreReferenceVersion = 2
                    document.scoreRelativePaths = newReferences
                    document.scorePaths = legacyPaths
                    document.relativeSavedTranspositions = relativeOffsets
                    document.savedTranspositions = compatibilityOffsets
                    if let data = try? JSONEncoder().encode(document) {
                        try? data.write(to: item, options: .atomic)
                    }
                }
            } else if ext == "scorelink",
                      var link = try? JSONDecoder().decode(SetlistScoreLink.self, from: Data(contentsOf: item)) {
                let currentReference = link.relativeSourcePath ?? link.sourcePath
                let resolved = Self.resolveStoredReference(currentReference, scoreRoot: scoreRoot)
                guard let remapped = Self.remappedURL(resolved, from: old, to: new) else { continue }
                link.sourcePath = remapped.path
                link.relativeSourcePath = Self.persistentReference(for: remapped, scoreRoot: scoreRoot)
                if let data = try? JSONEncoder().encode(link) {
                    try? data.write(to: item, options: .atomic)
                }
            }
        }
    }

    private static func resolveStoredReference(_ reference: String, scoreRoot: URL) -> URL {
        if reference.hasPrefix("/") {
            let absolute = URL(fileURLWithPath: reference).standardizedFileURL
            let components = absolute.pathComponents
            if let index = components.lastIndex(of: scoreRoot.lastPathComponent), index + 1 < components.count {
                let relative = components[(index + 1)...].joined(separator: "/")
                return scoreRoot.appendingPathComponent(relative).standardizedFileURL
            }
            return absolute
        }
        return scoreRoot.appendingPathComponent(reference).standardizedFileURL
    }

    private static func persistentReference(for url: URL, scoreRoot: URL) -> String {
        let normalized = url.standardizedFileURL
        let rootPath = scoreRoot.standardizedFileURL.path
        if normalized.path.hasPrefix(rootPath + "/") {
            return String(normalized.path.dropFirst(rootPath.count + 1))
        }
        return normalized.path
    }

    private static func remappedURL(_ candidate: URL, from old: URL, to new: URL) -> URL? {
        let candidatePath = candidate.standardizedFileURL.path
        let oldPath = old.standardizedFileURL.path
        guard candidatePath == oldPath || candidatePath.hasPrefix(oldPath + "/") else { return nil }
        let suffix = String(candidatePath.dropFirst(oldPath.count))
        return URL(fileURLWithPath: new.standardizedFileURL.path + suffix).standardizedFileURL
    }

    private func scoreMetadata(for url: URL) -> (Int?, Int?) {
        let cacheKey = url.standardizedFileURL.path
        if let cached = scoreMetadataCache[cacheKey] { return cached }
        let xmlData: Data?
        if url.pathExtension.lowercased() == "mscz" {
            if let archive = try? Data(contentsOf: url, options: [.mappedIfSafe]),
               let files = try? NativeZIPExtractor.extract(from: archive),
               let name = files.keys.first(where: { !$0.contains("/") && $0.lowercased().hasSuffix(".mscx") }) {
                xmlData = files[name]
            } else {
                xmlData = nil
            }
        } else {
            xmlData = try? Data(contentsOf: url, options: [.mappedIfSafe])
        }
        guard let data = xmlData, let xml = String(data: data, encoding: .utf8) else {
            scoreMetadataCache[cacheKey] = (nil, nil)
            return (nil, nil)
        }
        let key = Self.firstInteger(pattern: #"<concertKey>\s*(-?\d+)\s*</concertKey>"#, in: xml)
        var bpm = Self.firstInteger(pattern: #"<text>(?:(?!</text>).)*?=\s*(\d{2,3})(?:\.\d+)?"#, in: xml)
        if bpm == nil, let tempo = Self.firstDouble(pattern: #"<tempo>\s*([0-9]+(?:\.[0-9]+)?)\s*</tempo>"#, in: xml) {
            bpm = Int((tempo * 60).rounded())
        }
        let result = (key, bpm)
        scoreMetadataCache[cacheKey] = result
        return result
    }

    private static func firstInteger(pattern: String, in text: String) -> Int? {
        guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive, .dotMatchesLineSeparators]),
              let match = regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
              let range = Range(match.range(at: 1), in: text) else { return nil }
        return Int(text[range])
    }

    private static func firstDouble(pattern: String, in text: String) -> Double? {
        guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive, .dotMatchesLineSeparators]),
              let match = regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
              let range = Range(match.range(at: 1), in: text) else { return nil }
        return Double(text[range])
    }

    private static func keyName(for key: Int) -> String {
        let names = ["C♭", "G♭", "D♭", "A♭", "E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯"]
        return names[max(-7, min(7, key)) + 7]
    }

    private static func transposedKeyName(_ key: Int, by semitones: Int) -> String {
        guard semitones != 0 else { return keyName(for: key) }
        let originalPitch = ((key * 7) % 12 + 12) % 12
        let pitch = (originalPitch + semitones % 12 + 12) % 12
        let names = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"]
        return names[pitch]
    }

    func isSetlistDocument(_ url: URL) -> Bool {
        url.pathExtension.lowercased() == setlistExtension && readSetlist(at: url.standardizedFileURL) != nil
    }

    func isSharedSetlistItem(_ url: URL) -> Bool {
        let target = url.standardizedFileURL
        return target != sharedSetlistsURL.standardizedFileURL
            && isInSharedSetlists(target)
            && fileManager.fileExists(atPath: target.path)
    }

    func isSharedSetlistDocument(_ url: URL) -> Bool {
        guard isInSharedSetlists(url), let document = readSetlist(at: url.standardizedFileURL) else { return false }
        return (document.mode ?? .personal) == .sharedSnapshot
    }

    func displayName(for entry: SetlistBrowserEntry) -> String {
        if entry.isDirectory { return entry.url.lastPathComponent }
        if let setlist = readSetlist(at: entry.url) { return setlist.name }
        guard let link = readLink(at: entry.url) else { return entry.url.deletingPathExtension().lastPathComponent }
        return link.displayName
    }

    func sourceURL(for entry: SetlistBrowserEntry) -> URL? {
        guard !entry.isDirectory, entry.url.pathExtension.lowercased() == linkExtension,
              let link = readLink(at: entry.url) else { return nil }
        if let relative = link.relativeSourcePath {
            return resolveScoreReference(relative, fallbackAbsolutePath: link.sourcePath)
        }
        return resolveScoreReference(link.sourcePath)
    }

    func isValidScoreLink(_ url: URL) -> Bool {
        url.pathExtension.lowercased() == linkExtension && readLink(at: url) != nil
    }

    func dragProvider(for url: URL) -> NSItemProvider {
        NSItemProvider(object: url as NSURL)
    }

    /// Setlist Browser drops internal folders/links by moving them. Drops from MeloScore create links.
    func acceptDrop(_ providers: [NSItemProvider], into destination: URL) -> Bool {
        let candidates = providers.filter { $0.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) }
        guard !candidates.isEmpty, isInsideSetlist(destination), isDirectory(destination), !isInTrash(destination) else { return false }

        for provider in candidates {
            provider.loadObject(ofClass: NSURL.self) { [weak self] object, error in
                guard error == nil, let nsURL = object as? NSURL else { return }
                let sourceURL = (nsURL as URL).standardizedFileURL
                Task { @MainActor [weak self] in
                    self?.receiveDrop(sourceURL, into: destination)
                }
            }
        }
        return true
    }

    /// Returns true only for an existing item owned by Setlist Library.
    /// Setlist score links are moved as link files; their original MeloScore
    /// documents remain untouched.
    func canMoveToTrash(_ url: URL) -> Bool {
        let target = url.standardizedFileURL
        return isInsideSetlist(target)
            && target != rootURL.standardizedFileURL
            && target != sharedSetlistsURL.standardizedFileURL
            && target != trashURL.standardizedFileURL
            && !isInTrash(target)
            && fileManager.fileExists(atPath: target.path)
    }

    func acceptDropIntoTrash(_ providers: [NSItemProvider]) -> Bool {
        let candidates = providers.filter { $0.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) }
        guard !candidates.isEmpty, !isShowingTrash else { return false }
        for provider in candidates {
            provider.loadObject(ofClass: NSURL.self) { [weak self] object, error in
                guard error == nil, let nsURL = object as? NSURL else { return }
                let sourceURL = (nsURL as URL).standardizedFileURL
                Task { @MainActor [weak self] in
                    guard let self, self.isInsideSetlist(sourceURL), !self.isInTrash(sourceURL) else { return }
                    self.requestMoveToTrash([sourceURL])
                }
            }
        }
        return true
    }

    /// Starts a Setlist Trash operation. Imported Shared Snapshots may have a
    /// matching score-assets folder in the separate MeloScore library; ask before
    /// moving that folder as well.
    func requestMoveToTrash(_ urls: [URL]) {
        let targets = uniqueTopLevel(urls).filter {
            isInsideSetlist($0) && !isInTrash($0)
                && $0 != rootURL.standardizedFileURL
                && $0 != sharedSetlistsURL.standardizedFileURL
                && fileManager.fileExists(atPath: $0.path)
        }
        guard !targets.isEmpty else { return }
        let matchingFolders = matchingSharedScoreFolders(for: targets)
        if matchingFolders.isEmpty {
            moveToTrash(targets)
        } else {
            pendingTrashRequest = PendingSetlistTrashRequest(
                setlistURLs: targets,
                sharedScoreFolderURLs: matchingFolders
            )
        }
    }

    /// Completes the pending Setlist Trash operation and returns the score-side
    /// folders only when the user explicitly chose Yes.
    func resolvePendingTrashRequest(includeSharedScores: Bool) -> [URL] {
        guard let request = pendingTrashRequest else { return [] }
        pendingTrashRequest = nil
        moveToTrash(request.setlistURLs)
        return includeSharedScores ? request.sharedScoreFolderURLs : []
    }

    private func matchingSharedScoreFolders(for targets: [URL]) -> [URL] {
        let sharedRoot = scoreRootURL.appendingPathComponent("Shared Setlists", isDirectory: true)
        guard fileManager.fileExists(atPath: sharedRoot.path) else { return [] }

        var setlistFiles: [URL] = []
        for target in targets {
            if isSetlistDocument(target) {
                setlistFiles.append(target)
            } else if isDirectory(target),
                      let enumerator = fileManager.enumerator(
                        at: target,
                        includingPropertiesForKeys: [.isDirectoryKey],
                        options: [.skipsHiddenFiles]
                      ) {
                for case let childURL as URL in enumerator where childURL.pathExtension.lowercased() == setlistExtension {
                    if isSetlistDocument(childURL) { setlistFiles.append(childURL) }
                }
            }
        }

        let sharedFolders = ((try? fileManager.contentsOfDirectory(
            at: sharedRoot,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        )) ?? []).filter { isDirectory($0) }

        var matched: [URL] = []
        for setlistFile in setlistFiles {
            guard let document = readSetlist(at: setlistFile),
                  (document.mode ?? .personal) == .sharedSnapshot else { continue }

            var folderMatch: URL?
            if let setlistID = document.setlistID {
                folderMatch = sharedFolders.first { folder in
                    let markerURL = folder.appendingPathComponent(".meloscore-setlist.json")
                    guard let data = try? Data(contentsOf: markerURL),
                          let marker = try? JSONDecoder().decode(SharedSetlistFolderMarker.self, from: data) else { return false }
                    return marker.setlistID == setlistID
                }
            }

            // Compatibility for Shared Setlists imported before Build 94 added
            // the stable marker: the legacy importer used the same visible name.
            if folderMatch == nil {
                folderMatch = sharedFolders.first {
                    FolderNode.displayName(for: $0).localizedCaseInsensitiveCompare(document.name) == .orderedSame
                }
            }
            if let folderMatch { matched.append(folderMatch) }
        }
        return Array(Set(matched.map { $0.standardizedFileURL })).sorted { $0.path < $1.path }
    }

    func moveToTrash(_ urls: [URL]) {
        let targets = uniqueTopLevel(urls).filter {
            isInsideSetlist($0) && !isInTrash($0)
                && $0 != rootURL.standardizedFileURL
                && $0 != sharedSetlistsURL.standardizedFileURL
                && fileManager.fileExists(atPath: $0.path)
        }
        for source in targets {
            let destination = uniqueURL(for: source.lastPathComponent, in: trashURL)
            let originalRelativePath = relativePath(of: source, under: rootURL)
            do {
                try fileManager.moveItem(at: source, to: destination)
                LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: source, to: destination)
                do {
                    var origins = readTrashOrigins()
                    origins[destination.lastPathComponent] = originalRelativePath
                    try writeTrashOrigins(origins)
                } catch {
                    print("Could not record original Setlist folder for Trash item \(destination.lastPathComponent): \(error)")
                }
            } catch { print("Could not move Setlist item to Trash: \(error)") }
        }
        if let containingTarget = targets.first(where: { isSameOrDescendant(selectedFolderURL, of: $0) }) {
            selectedFolderURL = isInSharedSetlists(containingTarget) ? sharedSetlistsURL : rootURL
        }
        refresh()
    }

    /// Restores one or more Setlist items to their original folder by default.
    /// Passing an explicit destination is reserved for intentional drag-and-drop
    /// restoration into a folder chosen by the user.
    func restoreFromTrash(_ urls: [URL], into destinationFolder: URL? = nil) {
        let targets = uniqueTopLevel(urls).filter {
            isInTrash($0) && $0.standardizedFileURL != trashURL.standardizedFileURL
                && fileManager.fileExists(atPath: $0.path)
        }.sorted {
            let leftDepth = intendedRecoveryURL(for: $0).pathComponents.count
            let rightDepth = intendedRecoveryURL(for: $1).pathComponents.count
            if leftDepth != rightDepth { return leftDepth < rightDepth }
            return $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedAscending
        }
        guard !targets.isEmpty else { return }

        var origins = readTrashOrigins()
        var restoredURLs: [URL] = []
        for source in targets {
            let intendedURL = intendedRecoveryURL(for: source, origins: origins)
            let destination = (destinationFolder ?? intendedURL.deletingLastPathComponent()).standardizedFileURL
            guard isInsideSetlist(destination), !isInTrash(destination) else { continue }
            let preferredName = destinationFolder == nil ? intendedURL.lastPathComponent : source.lastPathComponent
            let target = uniqueURL(for: preferredName, in: destination)
            do {
                try fileManager.createDirectory(at: destination, withIntermediateDirectories: true)
                try fileManager.moveItem(at: source, to: target)
                LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: source, to: target)
                origins.removeValue(forKey: source.lastPathComponent)
                restoredURLs.append(target)
            } catch { print("Could not restore Setlist item: \(error)") }
        }
        do { try writeTrashOrigins(origins) }
        catch { print("Could not update Setlist Trash recovery records: \(error)") }
        if destinationFolder == nil, let firstRestored = restoredURLs.first {
            selectedFolderURL = firstRestored.deletingLastPathComponent()
        }
        refresh()
    }

    /// Convenience action used by a row's Restore menu. Toolbar multi-restore
    /// and drag-out-of-Trash use the same destination-aware implementation.
    func recoverFromTrash(_ url: URL) {
        restoreFromTrash([url])
    }

    func permanentlyDelete(_ url: URL) {
        let target = url.standardizedFileURL
        guard isInTrash(target), target != trashURL.standardizedFileURL else { return }
        do {
            LibraryMetadataStore.shared.deleteMetadata(domain: .setlists, rootURL: rootURL, at: target)
            try fileManager.removeItem(at: target)
            var origins = readTrashOrigins()
            origins.removeValue(forKey: target.lastPathComponent)
            try writeTrashOrigins(origins)
        } catch { print("Could not permanently delete Setlist item: \(error)") }
        refresh()
    }

    func emptyTrash() {
        do {
            let items = try fileManager.contentsOfDirectory(at: trashURL, includingPropertiesForKeys: nil, options: [.skipsHiddenFiles])
            for item in items {
                LibraryMetadataStore.shared.deleteMetadata(domain: .setlists, rootURL: rootURL, at: item)
                try fileManager.removeItem(at: item)
            }
            try writeTrashOrigins([:])
            refresh()
        } catch {
            print("Could not empty Setlist Trash: \(error)")
        }
    }

    func isTrashItem(_ url: URL) -> Bool {
        isInTrash(url) && url.standardizedFileURL != trashURL.standardizedFileURL
    }

    private func receiveDrop(_ source: URL, into destination: URL) {
        let normalizedSource = source.standardizedFileURL
        let normalizedDestination = destination.standardizedFileURL
        guard normalizedDestination != normalizedSource,
              isInsideSetlist(normalizedDestination), !isInTrash(normalizedDestination),
              isDirectory(normalizedDestination),
              !isSameOrDescendant(normalizedDestination, of: normalizedSource) else { return }

        if isInsideSetlist(normalizedSource) {
            let isRestoringFromTrash = isInTrash(normalizedSource)
            guard normalizedSource != rootURL.standardizedFileURL,
                  normalizedSource != trashURL.standardizedFileURL,
                  normalizedSource != sharedSetlistsURL.standardizedFileURL else { return }

            if isInSharedSetlists(normalizedSource) {
                if isInSharedSetlists(normalizedDestination) {
                    // Shared items remain read-only in terms of their contents,
                    // but users may organise them by moving them between folders
                    // inside the Shared Setlists collection. A drop into My
                    // Setlists is handled separately below as a Personal Copy.
                    if normalizedSource.deletingLastPathComponent().standardizedFileURL == normalizedDestination {
                        return
                    }

                    let target = uniqueURL(for: normalizedSource.lastPathComponent, in: normalizedDestination)
                    do {
                        try fileManager.moveItem(at: normalizedSource, to: target)
                        LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: normalizedSource, to: target)

                        if isSameOrDescendant(selectedFolderURL, of: normalizedSource) {
                            let suffix = String(selectedFolderURL.standardizedFileURL.path.dropFirst(normalizedSource.path.count))
                            selectedFolderURL = URL(fileURLWithPath: target.path + suffix, isDirectory: true)
                        }
                        refresh()
                    } catch {
                        print("Could not move Shared Setlist item: \(error.localizedDescription)")
                    }
                    return
                }

                // Dropping shared content into My Setlists creates an independent
                // Personal Copy with new track identities; folders copy their
                // personal hierarchy without changing the shared source.
                if isSetlistDocument(normalizedSource) {
                    guard createPersonalCopy(from: normalizedSource, into: normalizedDestination) != nil else {
                        print("Could not create a Personal Copy from shared Setlist.")
                        return
                    }
                    return
                }
                if isDirectory(normalizedSource) {
                    _ = copySharedSetlistFolder(from: normalizedSource, into: normalizedDestination)
                }
                return
            }

            // My Setlists items may be rearranged only within My Setlists.
            // Restore-from-Trash can return to a personal folder, never Shared Setlists.
            guard !isInSharedSetlists(normalizedDestination) else { return }
            if !isRestoringFromTrash,
               normalizedSource.deletingLastPathComponent().standardizedFileURL == normalizedDestination {
                return
            }

            let target = uniqueURL(for: normalizedSource.lastPathComponent, in: normalizedDestination)
            do {
                try fileManager.moveItem(at: normalizedSource, to: target)
                LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: normalizedSource, to: target)
                if isRestoringFromTrash {
                    var origins = readTrashOrigins()
                    origins.removeValue(forKey: normalizedSource.lastPathComponent)
                    try writeTrashOrigins(origins)
                }
            } catch { print("Could not move Setlist item: \(error)") }
            refresh()
            return
        }

        guard !isInSharedSetlists(normalizedDestination),
              supportedScoreExtensions.contains(normalizedSource.pathExtension.lowercased()) else { return }
        addScoreLinks([normalizedSource], into: normalizedDestination)
    }

    private func copySharedSetlistFolder(from sourceFolder: URL, into destinationParent: URL) -> URL? {
        let destination = uniqueURL(for: sourceFolder.lastPathComponent, in: destinationParent)
        do {
            try fileManager.createDirectory(at: destination, withIntermediateDirectories: false)
            for entry in readEntries(in: sourceFolder) {
                if entry.isDirectory {
                    _ = copySharedSetlistFolder(from: entry.url, into: destination)
                } else if isSetlistDocument(entry.url) {
                    _ = createPersonalCopy(from: entry.url, into: destination)
                }
            }
            selectedFolderURL = destinationParent
            isShowingTrash = false
            isShowingSharedSetlists = false
            refresh()
            return destination
        } catch {
            print("Could not copy shared Setlist folder: \(error.localizedDescription)")
            return nil
        }
    }

    /// Moves legacy Shared Snapshot documents from the old mixed Setlist root
    /// into the new dedicated Shared Setlists collection. Existing subfolder
    /// paths are mirrored so the user's structure is retained.
    private func migrateLegacySharedSetlistsIntoCollection() {
        guard let enumerator = fileManager.enumerator(
            at: rootURL,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        ) else { return }

        var sharedDocuments: [URL] = []
        for case let item as URL in enumerator {
            if isInTrash(item) || isInSharedSetlists(item) { continue }
            guard isSetlistDocument(item),
                  let document = readSetlist(at: item),
                  (document.mode ?? .personal) == .sharedSnapshot else { continue }
            sharedDocuments.append(item.standardizedFileURL)
        }

        for source in sharedDocuments {
            let relativeParent = source.deletingLastPathComponent().standardizedFileURL.path
                .replacingOccurrences(of: rootURL.standardizedFileURL.path, with: "")
                .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            let destinationParent = relativeParent.isEmpty
                ? sharedSetlistsURL
                : sharedSetlistsURL.appendingPathComponent(relativeParent, isDirectory: true)
            do {
                try fileManager.createDirectory(at: destinationParent, withIntermediateDirectories: true)
                let destination = uniqueURL(for: source.lastPathComponent, in: destinationParent)
                try fileManager.moveItem(at: source, to: destination)
                LibraryMetadataStore.shared.remapPaths(domain: .setlists, rootURL: rootURL, from: source, to: destination)
            } catch {
                print("Could not migrate legacy Shared Setlist \(source.lastPathComponent): \(error.localizedDescription)")
            }
        }
    }

    private func makeFolderTree(at folder: URL) -> [SetlistFolderNode] {
        guard let children = try? fileManager.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.isDirectoryKey, .isHiddenKey], options: [.skipsHiddenFiles]) else { return [] }
        return children.compactMap { child -> SetlistFolderNode? in
            guard child.standardizedFileURL != trashURL.standardizedFileURL,
                  !(folder.standardizedFileURL == rootURL.standardizedFileURL && child.standardizedFileURL == sharedSetlistsURL.standardizedFileURL),
                  let values = try? child.resourceValues(forKeys: [.isDirectoryKey, .isHiddenKey]),
                  values.isDirectory == true, values.isHidden != true else { return nil }
            return SetlistFolderNode(url: child, children: makeFolderTree(at: child))
        }.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    private func readEntries(in folder: URL) -> [SetlistBrowserEntry] {
        guard let urls = try? fileManager.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.isDirectoryKey, .isHiddenKey], options: [.skipsHiddenFiles]) else { return [] }
        return urls.compactMap { url -> SetlistBrowserEntry? in
            if folder.standardizedFileURL == rootURL.standardizedFileURL,
               url.standardizedFileURL == sharedSetlistsURL.standardizedFileURL { return nil }
            guard let values = try? url.resourceValues(forKeys: [.isDirectoryKey, .isHiddenKey]), values.isHidden != true else { return nil }
            let directory = values.isDirectory == true
            let isScoreLink = url.pathExtension.lowercased() == linkExtension && readLink(at: url) != nil
            let isSetlist = url.pathExtension.lowercased() == setlistExtension && readSetlist(at: url) != nil
            guard directory || isScoreLink || isSetlist else { return nil }
            return SetlistBrowserEntry(url: url, isDirectory: directory)
        }.sorted { lhs, rhs in
            if lhs.isDirectory != rhs.isDirectory { return lhs.isDirectory && !rhs.isDirectory }
            return displayName(for: lhs).localizedStandardCompare(displayName(for: rhs)) == .orderedAscending
        }
    }

    private func readLink(at url: URL) -> SetlistScoreLink? {
        guard let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(SetlistScoreLink.self, from: data)
    }

    private func readSetlist(at url: URL) -> SetlistDocument? {
        guard url.pathExtension.lowercased() == setlistExtension,
              let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(SetlistDocument.self, from: data)
    }

    private func uniqueLinkURL(for sourceName: String, in folder: URL) -> URL {
        let ext = URL(fileURLWithPath: sourceName).pathExtension
        let base = ext.isEmpty ? sourceName : String(sourceName.dropLast(ext.count + 1))
        var candidate = folder.appendingPathComponent("\(base).\(linkExtension)")
        var index = 2
        while fileManager.fileExists(atPath: candidate.path) {
            candidate = folder.appendingPathComponent("\(base) (\(index)).\(linkExtension)")
            index += 1
        }
        return candidate
    }

    private func uniqueSetlistDocumentURL(for name: String, in folder: URL, excluding excludedURL: URL?) -> URL {
        var candidate = folder.appendingPathComponent("\(name).\(setlistExtension)")
        var index = 2
        while fileManager.fileExists(atPath: candidate.path), candidate.standardizedFileURL != excludedURL?.standardizedFileURL {
            candidate = folder.appendingPathComponent("\(name) (\(index)).\(setlistExtension)")
            index += 1
        }
        return candidate
    }

    private func uniqueURL(for name: String, in folder: URL) -> URL {
        var candidate = folder.appendingPathComponent(name)
        let ext = candidate.pathExtension
        let base = ext.isEmpty ? name : String(name.dropLast(ext.count + 1))
        var index = 2
        while fileManager.fileExists(atPath: candidate.path) {
            candidate = folder.appendingPathComponent(ext.isEmpty ? "\(base) (\(index))" : "\(base) (\(index)).\(ext)")
            index += 1
        }
        return candidate
    }

    private func relativePath(of item: URL, under root: URL) -> String {
        let rootPath = root.standardizedFileURL.path
        let itemPath = item.standardizedFileURL.path
        guard itemPath.hasPrefix(rootPath + "/") else { return item.lastPathComponent }
        return String(itemPath.dropFirst(rootPath.count + 1))
    }

    private func intendedRecoveryURL(for trashedItem: URL, origins: [String: String]? = nil) -> URL {
        let pathMap = origins ?? readTrashOrigins()
        guard let relativePath = pathMap[trashedItem.lastPathComponent],
              !relativePath.isEmpty else {
            // Backward compatibility for items trashed before origin tracking.
            return rootURL.appendingPathComponent(trashedItem.lastPathComponent)
        }

        let candidate = rootURL.appendingPathComponent(relativePath).standardizedFileURL
        let rootPath = rootURL.standardizedFileURL.path
        guard candidate.path.hasPrefix(rootPath + "/"), !isInTrash(candidate) else {
            return rootURL.appendingPathComponent(trashedItem.lastPathComponent)
        }
        return candidate
    }

    private func trashOriginsURL() -> URL {
        trashURL.appendingPathComponent(trashOriginManifestName, isDirectory: false)
    }

    private func readTrashOrigins() -> [String: String] {
        guard let data = try? Data(contentsOf: trashOriginsURL()),
              let manifest = try? JSONDecoder().decode(SetlistTrashOriginManifest.self, from: data) else {
            return [:]
        }
        return manifest.origins
    }

    private func writeTrashOrigins(_ origins: [String: String]) throws {
        let url = trashOriginsURL()
        guard !origins.isEmpty else {
            if fileManager.fileExists(atPath: url.path) { try fileManager.removeItem(at: url) }
            return
        }
        try fileManager.createDirectory(at: trashURL, withIntermediateDirectories: true)
        let data = try JSONEncoder().encode(SetlistTrashOriginManifest(origins: origins))
        try data.write(to: url, options: .atomic)
        var values = URLResourceValues()
        values.isHidden = true
        var mutableURL = url
        try? mutableURL.setResourceValues(values)
    }

    private func uniqueTopLevel(_ urls: [URL]) -> [URL] {
        let sorted = Array(Set(urls.map { $0.standardizedFileURL })).sorted { $0.path.count < $1.path.count }
        var result: [URL] = []
        for url in sorted where !result.contains(where: { isSameOrDescendant(url, of: $0) }) { result.append(url) }
        return result
    }

    private func isValidName(_ name: String) -> Bool {
        !name.isEmpty && !["/", "\\", ":"].contains(where: name.contains) && name != "." && name != ".."
    }

    private func isDirectory(_ url: URL) -> Bool {
        (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true
    }

    private func isInsideSetlist(_ url: URL) -> Bool {
        let root = rootURL.standardizedFileURL.path
        let path = url.standardizedFileURL.path
        return path == root || path.hasPrefix(root + "/")
    }

    private func isInSharedSetlists(_ url: URL) -> Bool {
        isSameOrDescendant(url, of: sharedSetlistsURL)
    }

    private func isInTrash(_ url: URL) -> Bool {
        let trash = trashURL.standardizedFileURL.path
        let path = url.standardizedFileURL.path
        return path == trash || path.hasPrefix(trash + "/")
    }

    private func isSameOrDescendant(_ candidate: URL, of parent: URL) -> Bool {
        let parentPath = parent.standardizedFileURL.path
        let candidatePath = candidate.standardizedFileURL.path
        return candidatePath == parentPath || candidatePath.hasPrefix(parentPath + "/")
    }
}

private extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
