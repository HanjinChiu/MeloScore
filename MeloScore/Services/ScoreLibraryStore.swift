import Foundation
import SwiftUI
import UniformTypeIdentifiers
import Combine

struct LibraryImportProgress: Equatable {
    let fraction: Double?
    let message: String
}

struct ScoreLibraryReservation {
    let allowedCount: Int
    let reservedCount: Int
    let reachedLimit: Bool
    let isUnlimited: Bool
}

enum ScoreLibraryQuotaError: LocalizedError {
    case reachedLimit

    var errorDescription: String? {
        "The limit of score library in MeloScore Lite has been reached. To unlock all functions, please purchase MeloScore."
    }
}

/// Persists the pre-Trash location for each top-level item in the score Trash.
/// Paths are relative to the MeloScore root so they remain valid after an app
/// container restore or reinstall that preserves Documents.
private struct ScoreTrashOriginManifest: Codable {
    var origins: [String: String] = [:]
}

@MainActor
final class ScoreLibraryStore: ObservableObject {
    let rootURL: URL
    let trashURL: URL
    /// Imported Setlist score assets live in a dedicated system collection,
    /// separate from the user's ordinary Library folders.
    let sharedSetlistsURL: URL

    @Published private(set) var entries: [BrowserEntry] = []
    @Published private(set) var folderTree: [FolderNode] = []
    @Published private(set) var sharedFolderTree: [FolderNode] = []
    /// The sidebar uses this path to reveal a newly imported folder automatically.
    @Published private(set) var folderTreeScrollTargetPath: String?
    @Published var selectedFolderURL: URL
    @Published private(set) var isShowingTrash = false
    @Published private(set) var isShowingSharedSetlists = false
    @Published private(set) var sharedSetlistsItemCount = 0
    @Published var selectedEntryURL: URL?
    @Published private(set) var setlist: [URL] = []
    @Published private(set) var trashItemCount = 0
    @Published private(set) var importProgress: LibraryImportProgress?
    /// All app-level notices and recovery conflicts share one alert presenter.
    /// Keeping a single presentation state avoids competing SwiftUI .alert modifiers.
    @Published var activeAlert: LibraryAlertState?
    @Published var alertInputText = ""

    private var pendingRecoveryURLs: [URL] = []
    private var currentImportID: UUID?
    private var reservedScoreSlots = 0
    let accessController: LibraryAccessController

    private let trashOriginManifestName = ".meloscore-trash-origins.json"

    private let fileManager = FileManager.default
    private let supportedExtensions: Set<String> = ["mscz", "mscx"]
    private let supportedDocumentExtensions: Set<String> = ["pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"]
    private var supportedLibraryExtensions: Set<String> { supportedExtensions.union(supportedDocumentExtensions) }

    init(accessController: LibraryAccessController) {
        self.accessController = accessController
        let documents = fileManager.urls(for: .documentDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory(), isDirectory: true)
                .appendingPathComponent("Documents", isDirectory: true)
        let libraryRoot = documents.appendingPathComponent("MeloScore", isDirectory: true)

        rootURL = libraryRoot
        trashURL = libraryRoot.appendingPathComponent(".Trash", isDirectory: true)
        sharedSetlistsURL = libraryRoot.appendingPathComponent("Shared Setlists", isDirectory: true)
        selectedFolderURL = libraryRoot

        do {
            try fileManager.createDirectory(at: libraryRoot, withIntermediateDirectories: true)
            try fileManager.createDirectory(at: trashURL, withIntermediateDirectories: true)
            try fileManager.createDirectory(at: sharedSetlistsURL, withIntermediateDirectories: true)
            repairLegacyScoreFilenames(in: libraryRoot)
        } catch {
            present("Could Not Prepare Library", message: error.localizedDescription)
        }
        refresh()
    }

    func refresh(scrollToFolder: URL? = nil) {
        LibraryMetadataStore.shared.reconcileScoreLibrary(
            rootURL: rootURL,
            supportedExtensions: supportedLibraryExtensions
        )
        folderTree = makeFolderTree(at: rootURL, depth: 0)
        sharedFolderTree = makeFolderTree(at: sharedSetlistsURL, depth: 0)
        if let scrollToFolder {
            let target = scrollToFolder.standardizedFileURL
            let scrollPath: String?
            if isInSharedSetlists(target) {
                // The imported assets are hidden from the ordinary Folder Tree;
                // reveal their dedicated Shared Setlists system row instead.
                scrollPath = sharedSetlistsURL.standardizedFileURL.path
            } else {
                scrollPath = isInsideLibrary(target) && isDirectory(target) ? target.path : nil
            }
            // Re-emit even when the same shared system row is requested after
            // another import, so the sidebar scrolls each time.
            folderTreeScrollTargetPath = nil
            if let scrollPath {
                DispatchQueue.main.async { [weak self] in
                    self?.folderTreeScrollTargetPath = scrollPath
                }
            }
        }
        if !isInsideLibrary(selectedFolderURL) || !fileManager.fileExists(atPath: selectedFolderURL.path) {
            selectedFolderURL = rootURL
        }
        isShowingTrash = isInTrash(selectedFolderURL)
        isShowingSharedSetlists = !isShowingTrash && isInSharedSetlists(selectedFolderURL)
        entries = readEntries(in: selectedFolderURL)
        selectedEntryURL = selectedEntryURL.flatMap { fileManager.fileExists(atPath: $0.path) ? $0 : nil }
        setlist = setlist.filter {
            fileManager.fileExists(atPath: $0.path) && isSupportedScore($0) && !isInTrash($0)
        }
        trashItemCount = readEntries(in: trashURL).count
        sharedSetlistsItemCount = readEntries(in: sharedSetlistsURL).count
    }

    func selectFolder(_ url: URL) {
        let target = url.standardizedFileURL
        guard isInsideLibrary(target), isDirectory(target) else { return }
        selectedFolderURL = target
        isShowingTrash = isInTrash(target)
        isShowingSharedSetlists = !isShowingTrash && isInSharedSetlists(target)
        selectedEntryURL = nil
        entries = readEntries(in: target)
    }

    func selectTrash() {
        selectedFolderURL = trashURL
        isShowingTrash = true
        isShowingSharedSetlists = false
        selectedEntryURL = nil
        entries = readEntries(in: trashURL)
    }

    /// Opens imported Shared Setlists as a system collection rather than an
    /// ordinary user-created folder in the alphabetical Folder Tree.
    func selectSharedSetlists() {
        do {
            try fileManager.createDirectory(at: sharedSetlistsURL, withIntermediateDirectories: true)
        } catch {
            present("Could Not Open Shared Setlists", message: error.localizedDescription)
            return
        }
        selectedFolderURL = sharedSetlistsURL
        isShowingTrash = false
        isShowingSharedSetlists = true
        selectedEntryURL = nil
        entries = readEntries(in: sharedSetlistsURL)
        sharedSetlistsItemCount = entries.count
    }

    func requestNewFolderPrompt() {
        guard !isShowingTrash, !isShowingSharedSetlists else { return }
        alertInputText = ""
        activeAlert = .newFolderInput()
    }

    func requestRenamePrompt(for url: URL) {
        let source = url.standardizedFileURL
        guard isInsideLibrary(source),
              source != rootURL.standardizedFileURL,
              source != trashURL.standardizedFileURL,
              !isInSharedSetlists(source),
              fileManager.fileExists(atPath: source.path) else {
            present("Could Not Rename Item", message: "The selected item is no longer available.")
            return
        }

        let directory = isDirectory(source)
        let initialName = directory ? source.lastPathComponent : ScoreDisplayName.forURL(source)
        alertInputText = initialName
        activeAlert = .renameInput(url: source, isDirectory: directory, initialInput: initialName)
    }

    func dismissActiveAlert() {
        activeAlert = nil
    }

    /// Counts unique physical score/document files everywhere under My Library,
    /// including Shared Scores and Trash. Setlist links are stored elsewhere
    /// and therefore do not consume additional slots.
    func scoreLibraryFileCount() -> Int {
        supportedScoreFiles(at: rootURL).count
    }

    func showReachedScoresLimit() {
        activeAlert = .reachedScoresLimit()
    }

    func reserveAvailableImportSlots() -> ScoreLibraryReservation {
        guard accessController.shouldEnforceLiteLimit else {
            return ScoreLibraryReservation(allowedCount: Int.max, reservedCount: 0, reachedLimit: false, isUnlimited: true)
        }
        let available = max(0, 2 - scoreLibraryFileCount() - reservedScoreSlots)
        guard available > 0 else {
            return ScoreLibraryReservation(allowedCount: 0, reservedCount: 0, reachedLimit: true, isUnlimited: false)
        }
        reservedScoreSlots += available
        return ScoreLibraryReservation(allowedCount: available, reservedCount: available, reachedLimit: false, isUnlimited: false)
    }

    func reserveScoreSlots(upTo requestedCount: Int) -> ScoreLibraryReservation {
        let requested = max(0, requestedCount)
        guard accessController.shouldEnforceLiteLimit else {
            return ScoreLibraryReservation(allowedCount: requested, reservedCount: 0, reachedLimit: false, isUnlimited: true)
        }
        let available = max(0, 2 - scoreLibraryFileCount() - reservedScoreSlots)
        let allowed = min(requested, available)
        reservedScoreSlots += allowed
        return ScoreLibraryReservation(
            allowedCount: allowed,
            reservedCount: allowed,
            reachedLimit: allowed < requested,
            isUnlimited: false
        )
    }

    @discardableResult
    func reserveExactScoreSlots(_ requestedCount: Int) throws -> Int {
        let requested = max(0, requestedCount)
        guard accessController.shouldEnforceLiteLimit else { return 0 }
        let available = max(0, 2 - scoreLibraryFileCount() - reservedScoreSlots)
        guard available >= requested else {
            throw ScoreLibraryQuotaError.reachedLimit
        }
        reservedScoreSlots += requested
        return requested
    }

    func releaseScoreSlots(_ count: Int) {
        guard count > 0 else { return }
        reservedScoreSlots = max(0, reservedScoreSlots - count)
    }

    private func supportedScoreFiles(at source: URL) -> [URL] {
        if !isDirectory(source) {
            return isSupportedLibraryFile(source) ? [source.standardizedFileURL] : []
        }
        guard let enumerator = fileManager.enumerator(
            at: source,
            includingPropertiesForKeys: [.isRegularFileKey, .isSymbolicLinkKey],
            options: []
        ) else { return [] }

        var urls: [URL] = []
        for case let url as URL in enumerator {
            guard let values = try? url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey]),
                  values.isRegularFile == true,
                  values.isSymbolicLink != true,
                  isSupportedLibraryFile(url) else { continue }
            urls.append(url.standardizedFileURL)
        }
        return urls.sorted {
            let left = String($0.path.dropFirst(source.standardizedFileURL.path.count)).lowercased()
            let right = String($1.path.dropFirst(source.standardizedFileURL.path.count)).lowercased()
            return left == right ? $0.path < $1.path : left < right
        }
    }

    /// Preserve accompanying non-score resources when copying a folder, but
    /// remove score files beyond the admitted quota in stable relative-path order.
    private func copyLibraryItem(_ source: URL, to destination: URL, allowedScoreFiles: Int) throws -> Int {
        let sourceScoreFiles = supportedScoreFiles(at: source)
        guard !sourceScoreFiles.isEmpty else {
            do {
                try fileManager.copyItem(at: source, to: destination)
                return 0
            } catch {
                try? fileManager.removeItem(at: destination)
                throw error
            }
        }
        guard allowedScoreFiles > 0 else { return 0 }
        do {
            try fileManager.copyItem(at: source, to: destination)
            let copiedScoreFiles = supportedScoreFiles(at: destination)
            for excess in copiedScoreFiles.dropFirst(min(allowedScoreFiles, copiedScoreFiles.count)) {
                // Failing to remove an over-quota score must roll back the copy;
                // silently ignoring the error could leave the Lite library over its limit.
                try fileManager.removeItem(at: excess)
            }
            pruneEmptyDirectories(under: destination)
            return min(allowedScoreFiles, sourceScoreFiles.count)
        } catch {
            try? fileManager.removeItem(at: destination)
            throw error
        }
    }

    private func pruneEmptyDirectories(under root: URL) {
        guard let enumerator = fileManager.enumerator(
            at: root,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: []
        ) else { return }
        let directories = (enumerator.allObjects as? [URL] ?? [])
            .filter { (try? $0.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true }
            .sorted { $0.path.count > $1.path.count }
        for directory in directories {
            if let children = try? fileManager.contentsOfDirectory(atPath: directory.path), children.isEmpty {
                try? fileManager.removeItem(at: directory)
            }
        }
    }

    func submitNewFolderName(_ rawName: String) {
        activeAlert = nil
        Task { @MainActor [weak self] in
            // Allow the native alert to dismiss before a validation notice can appear.
            try? await Task.sleep(nanoseconds: 220_000_000)
            self?.createFolder(named: rawName)
        }
    }

    func submitRename(_ url: URL, to rawName: String) {
        activeAlert = nil
        Task { @MainActor [weak self] in
            // Keep the next validation/result alert from competing with the input alert.
            try? await Task.sleep(nanoseconds: 220_000_000)
            self?.renameItem(url, to: rawName)
        }
    }

    func createFolder(named rawName: String) {
        guard !isShowingTrash, !isShowingSharedSetlists else { return }
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isValidItemName(name) else {
            present("Notice", message: "Enter a valid folder name.")
            return
        }
        let destination = selectedFolderURL.appendingPathComponent(name, isDirectory: true)
        guard !fileManager.fileExists(atPath: destination.path) else {
            present("Notice", message: "A folder or file with that name already exists.")
            return
        }
        do {
            try fileManager.createDirectory(at: destination, withIntermediateDirectories: false)
            refresh()
        } catch {
            present("Could Not Create Folder", message: error.localizedDescription)
        }
    }

    /// Creates a folder inside a user-owned destination selected by a copy sheet.
    /// Shared Scores and Trash are never valid destinations.
    @discardableResult
    func createFolder(named rawName: String, in parentURL: URL) -> URL? {
        let parent = parentURL.standardizedFileURL
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isInsideLibrary(parent), !isInTrash(parent), !isInSharedSetlists(parent),
              isDirectory(parent), fileManager.fileExists(atPath: parent.path),
              isValidItemName(name) else { return nil }
        let destination = parent.appendingPathComponent(name, isDirectory: true)
        guard !fileManager.fileExists(atPath: destination.path) else { return nil }
        do {
            try fileManager.createDirectory(at: destination, withIntermediateDirectories: false)
            refresh()
            return destination
        } catch {
            present("Could Not Create Folder", message: error.localizedDescription)
            return nil
        }
    }

    func renameItem(_ url: URL, to rawName: String) {
        let source = url.standardizedFileURL
        guard isInsideLibrary(source), source != rootURL.standardizedFileURL,
              source != trashURL.standardizedFileURL,
              !isInSharedSetlists(source) else {
            present("Notice", message: "This item cannot be renamed.")
            return
        }
        guard fileManager.fileExists(atPath: source.path) else {
            present("Notice", message: "This item no longer exists.")
            refresh()
            return
        }

        let directory = isDirectory(source)
        let enteredName = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isValidItemName(enteredName) else {
            present("Notice", message: "Enter a valid name.")
            return
        }

        let finalName: String
        if directory {
            finalName = enteredName
        } else {
            let ext = source.pathExtension
            let suffix = ".\(ext)"
            let base = enteredName.lowercased().hasSuffix(suffix.lowercased())
                ? String(enteredName.dropLast(suffix.count))
                : enteredName
            guard !base.isEmpty else {
                present("Notice", message: "The file name cannot be empty.")
                return
            }
            finalName = ext.isEmpty ? base : "\(base).\(ext)"
        }

        let destination = source.deletingLastPathComponent()
            .appendingPathComponent(finalName, isDirectory: directory)
            .standardizedFileURL
        if destination == source { return }
        guard !fileManager.fileExists(atPath: destination.path) else {
            present("Notice", message: "A folder or file with that name already exists.")
            return
        }

        do {
            try fileManager.moveItem(at: source, to: destination)
            LibraryMetadataStore.shared.remapPaths(domain: .scores, rootURL: rootURL, from: source, to: destination)
            SetlistLibraryStore.remapPersistedReferences(from: source, to: destination)
            remapTrackedURLs(from: source, to: destination)
            refresh()
            present(directory ? "Folder renamed." : "File renamed.")
        } catch {
            present("Could Not Rename Item", message: error.localizedDescription)
        }
    }

    /// Moves selected library items into the hidden on-disk Trash directory.
    /// Nothing is permanently deleted by this action.
    func moveItemsToTrash(_ urls: [URL]) {
        let targets = topLevelUniqueURLs(urls).filter {
            isInsideLibrary($0) && !isInTrash($0)
                && $0 != rootURL.standardizedFileURL
                && $0 != sharedSetlistsURL.standardizedFileURL
                && fileManager.fileExists(atPath: $0.path)
        }
        guard !targets.isEmpty else { return }

        do {
            try fileManager.createDirectory(at: trashURL, withIntermediateDirectories: true)
        } catch {
            present("Could Not Open Trash", message: error.localizedDescription)
            return
        }

        var moved: [(url: URL, isDirectory: Bool)] = []
        var failures: [String] = []
        var recoveryRecordWarnings: [String] = []
        for source in targets {
            let directory = isDirectory(source)
            let destination = uniqueDestination(for: source, in: trashURL, isDirectory: directory)
            let originalRelativePath = relativePath(of: source, under: rootURL)
            do {
                try fileManager.moveItem(at: source, to: destination)
                do {
                    var origins = readTrashOrigins()
                    origins[destination.lastPathComponent] = originalRelativePath
                    try writeTrashOrigins(origins)
                } catch {
                    recoveryRecordWarnings.append("\(source.lastPathComponent): \(error.localizedDescription)")
                }
                LibraryMetadataStore.shared.remapPaths(domain: .scores, rootURL: rootURL, from: source, to: destination)
                SetlistLibraryStore.remapPersistedReferences(from: source, to: destination)
                moved.append((url: source, isDirectory: directory))
                if isSameOrDescendant(selectedFolderURL, of: source) {
                    selectedFolderURL = isInSharedSetlists(source) ? sharedSetlistsURL : rootURL
                    isShowingTrash = false
                    isShowingSharedSetlists = isInSharedSetlists(source)
                }
                if let selected = selectedEntryURL, isSameOrDescendant(selected, of: source) {
                    selectedEntryURL = nil
                }
                setlist.removeAll { isSameOrDescendant($0, of: source) }
            } catch {
                failures.append("\(source.lastPathComponent): \(error.localizedDescription)")
            }
        }

        refresh()
        guard !moved.isEmpty else {
            present("Could Not Move to Trash", message: failures.joined(separator: "\n"))
            return
        }
        if !failures.isEmpty {
            present("Some Items Could Not Be Trashed", message: failures.joined(separator: "\n"))
            return
        }
        if !recoveryRecordWarnings.isEmpty {
            present("Trash Created with Recovery Warnings", message: "Some items were moved to Trash, but their original folder could not be recorded. They may recover to the MeloScore root.\n\n" + recoveryRecordWarnings.joined(separator: "\n"))
            return
        }

        present("Item(s) trashed.")
    }

    /// Requests restoration of Trash items. Name collisions are confirmed before
    /// any item is moved. If confirmed, conflicting names receive _1, _2, etc.
    func recoverItemsFromTrash(_ urls: [URL], deferConflictAlertForMenuDismissal: Bool = false) {
        let targets = topLevelUniqueURLs(urls).filter {
            isInTrash($0) && $0 != trashURL.standardizedFileURL
                && fileManager.fileExists(atPath: $0.path)
        }.sorted {
            let leftDepth = intendedRecoveryURL(for: $0).pathComponents.count
            let rightDepth = intendedRecoveryURL(for: $1).pathComponents.count
            if leftDepth != rightDepth { return leftDepth < rightDepth }
            return $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedAscending
        }
        guard !targets.isEmpty else {
            present("Could Not Recover Items", message: "The selected item is no longer in Trash. Refresh and try again.")
            return
        }

        var occupiedDestinations = Set<String>()
        let conflicts = targets.compactMap { source -> String? in
            let intended = intendedRecoveryURL(for: source)
            let destinationKey = recoveryDestinationKey(intended)
            let conflict = fileManager.fileExists(atPath: intended.path)
                || occupiedDestinations.contains(destinationKey)
            occupiedDestinations.insert(destinationKey)
            return conflict ? source.lastPathComponent : nil
        }

        if !conflicts.isEmpty {
            pendingRecoveryURLs = targets
            let alert = LibraryAlertState.recoveryConflict(conflicts)
            // Recover can be invoked from a Menu. Defer presentation by one
            // main-actor turn so SwiftUI can finish dismissing that Menu first.
            Task { @MainActor [weak self] in
                if deferConflictAlertForMenuDismissal {
                    // SwiftUI context menus can swallow an alert triggered in
                    // the same presentation transaction. Wait for the menu's
                    // dismissal animation before presenting the root alert.
                    try? await Task.sleep(nanoseconds: 350_000_000)
                }
                self?.activeAlert = alert
            }
            return
        }

        performRecovery(targets, resolvingConflicts: false)
    }

    func confirmRecoveryWithRenamedConflicts() {
        let targets = pendingRecoveryURLs
        pendingRecoveryURLs = []
        activeAlert = nil
        guard !targets.isEmpty else {
            Task { @MainActor [weak self] in
                try? await Task.sleep(nanoseconds: 250_000_000)
                self?.present("Could Not Recover Items", message: "No pending items were found to recover. Please try again.")
            }
            return
        }

        // Let the native confirmation alert dismiss before doing the move and
        // presenting the normal completion notice.
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 250_000_000)
            self?.performRecovery(targets, resolvingConflicts: true)
        }
    }

    /// True for items inside the imported Shared Setlists system collection.
    /// The collection root itself is not an item and cannot be transferred.
    func isSharedSetlistsItem(_ url: URL) -> Bool {
        let target = url.standardizedFileURL
        return target != sharedSetlistsURL.standardizedFileURL
            && isInSharedSetlists(target)
            && fileManager.fileExists(atPath: target.path)
    }

    /// Copies selected imported scores / Setlist asset folders into the user's
    /// ordinary MeloScore Library. The Shared Snapshot continues using its
    /// original files, so its stored score references are intentionally untouched.
    func copyItemsToLibrary(_ urls: [URL], to destinationFolder: URL? = nil) {
        let targets = topLevelUniqueURLs(urls).filter { isSharedSetlistsItem($0) }
        let destinationFolder = (destinationFolder ?? rootURL).standardizedFileURL
        guard !targets.isEmpty,
              isInsideLibrary(destinationFolder), !isInTrash(destinationFolder),
              !isInSharedSetlists(destinationFolder), isDirectory(destinationFolder),
              fileManager.fileExists(atPath: destinationFolder.path) else { return }

        let requestedScoreFiles = targets.reduce(0) { $0 + supportedScoreFiles(at: $1).count }
        let reservation = reserveScoreSlots(upTo: requestedScoreFiles)
        if requestedScoreFiles > 0 && reservation.allowedCount == 0 {
            showReachedScoresLimit()
            return
        }
        defer { releaseScoreSlots(reservation.reservedCount) }

        var remaining = reservation.allowedCount
        var copied: [URL] = []
        var failures: [String] = []
        for source in targets {
            let sourceCount = supportedScoreFiles(at: source).count
            let allowed = min(sourceCount, remaining)
            if sourceCount > 0 && allowed == 0 { continue }
            let destination = uniqueDestination(for: source, in: destinationFolder, isDirectory: isDirectory(source))
            do {
                _ = try copyLibraryItem(source, to: destination, allowedScoreFiles: allowed)
                copied.append(destination)
                remaining = max(0, remaining - allowed)
            } catch {
                try? fileManager.removeItem(at: destination)
                failures.append("\(source.lastPathComponent): \(error.localizedDescription)")
            }
        }

        refresh(scrollToFolder: copied.first(where: { isDirectory($0) }))
        if reservation.reachedLimit {
            showReachedScoresLimit()
        } else if !failures.isEmpty {
            present("Some Items Could Not Be Copied", message: failures.joined(separator: "\n"))
        } else if !copied.isEmpty {
            present("Copied to My Library", message: copied.count == 1
                ? copied[0].lastPathComponent
                : "\(copied.count) item(s) copied to My Library.")
        }
    }

    func cancelPendingRecovery() {
        pendingRecoveryURLs = []
        activeAlert = nil
    }

    /// Exposes Trash membership for contextual item actions.
    func isTrashItem(_ url: URL) -> Bool {
        isInTrash(url) && url.standardizedFileURL != trashURL.standardizedFileURL
    }

    private func performRecovery(_ targets: [URL], resolvingConflicts: Bool) {
        var recovered: [URL] = []
        var failures: [String] = []
        var occupiedDestinations = Set<String>()
        var origins = readTrashOrigins()

        for source in targets {
            let directory = isDirectory(source)
            let originalName = source.lastPathComponent
            let intendedURL = intendedRecoveryURL(for: source, origins: origins)
            let destinationFolder = intendedURL.deletingLastPathComponent()
            var destinationName = intendedURL.lastPathComponent
            let destination = destinationFolder.appendingPathComponent(destinationName, isDirectory: directory)
            let destinationKey = recoveryDestinationKey(destination)
            let hasConflict = fileManager.fileExists(atPath: destination.path)
                || occupiedDestinations.contains(destinationKey)

            if hasConflict {
                guard resolvingConflicts else {
                    failures.append("\(originalName): A name conflict appeared before recovery in \(destinationFolder.lastPathComponent).")
                    continue
                }
                destinationName = uniqueRecoveryName(
                    originalName: destinationName,
                    isDirectory: directory,
                    in: destinationFolder,
                    occupiedDestinations: occupiedDestinations
                )
            }

            let finalDestination = destinationFolder.appendingPathComponent(destinationName, isDirectory: directory)
            do {
                try fileManager.createDirectory(at: destinationFolder, withIntermediateDirectories: true)
                try fileManager.moveItem(at: source, to: finalDestination)
                LibraryMetadataStore.shared.remapPaths(domain: .scores, rootURL: rootURL, from: source, to: finalDestination)
                SetlistLibraryStore.remapPersistedReferences(from: source, to: finalDestination)
                recovered.append(finalDestination)
                occupiedDestinations.insert(recoveryDestinationKey(finalDestination))
                origins.removeValue(forKey: source.lastPathComponent)
            } catch {
                failures.append("\(originalName): \(error.localizedDescription)")
            }
        }

        do {
            try writeTrashOrigins(origins)
        } catch {
            failures.append("Could not update Trash recovery records: \(error.localizedDescription)")
        }

        selectedFolderURL = recovered.first?.deletingLastPathComponent() ?? rootURL
        isShowingTrash = false
        isShowingSharedSetlists = isInSharedSetlists(selectedFolderURL)
        selectedEntryURL = nil
        refresh()

        if !failures.isEmpty {
            present("Some Items Could Not Be Recovered", message: failures.joined(separator: "\n"))
        } else if recovered.count == 1, let first = recovered.first, isDirectory(first) {
            present("Folder recovered.")
        } else if recovered.allSatisfy({ !isDirectory($0) }) {
            present("Files recovered.")
        } else {
            present("Items recovered.")
        }
    }

    private func nameKey(_ name: String) -> String {
        name.precomposedStringWithCanonicalMapping.lowercased()
    }

    private func uniqueRecoveryName(
        originalName: String,
        isDirectory: Bool,
        in destinationFolder: URL,
        occupiedDestinations: Set<String>
    ) -> String {
        let originalURL = URL(fileURLWithPath: originalName)
        let ext = isDirectory ? "" : originalURL.pathExtension
        let base = isDirectory ? originalName : originalURL.deletingPathExtension().lastPathComponent
        for number in 1...9999 {
            let candidate = ext.isEmpty ? "\(base)_\(number)" : "\(base)_\(number).\(ext)"
            let candidateURL = destinationFolder.appendingPathComponent(candidate, isDirectory: isDirectory)
            if !fileManager.fileExists(atPath: candidateURL.path),
               !occupiedDestinations.contains(recoveryDestinationKey(candidateURL)) {
                return candidate
            }
        }
        let fallback = UUID().uuidString
        return ext.isEmpty ? fallback : "\(fallback).\(ext)"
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
            // Items trashed by older builds have no origin record; retain the
            // former root-level recovery behavior for backward compatibility.
            return rootURL.appendingPathComponent(trashedItem.lastPathComponent)
        }

        let candidate = rootURL.appendingPathComponent(relativePath).standardizedFileURL
        let rootPath = rootURL.standardizedFileURL.path
        guard candidate.path.hasPrefix(rootPath + "/"),
              !isInTrash(candidate) else {
            return rootURL.appendingPathComponent(trashedItem.lastPathComponent)
        }
        return candidate
    }

    private func recoveryDestinationKey(_ url: URL) -> String {
        url.deletingLastPathComponent().standardizedFileURL.path + "/" + nameKey(url.lastPathComponent)
    }

    private func trashOriginsURL() -> URL {
        trashURL.appendingPathComponent(trashOriginManifestName, isDirectory: false)
    }

    private func readTrashOrigins() -> [String: String] {
        guard let data = try? Data(contentsOf: trashOriginsURL()),
              let manifest = try? JSONDecoder().decode(ScoreTrashOriginManifest.self, from: data) else {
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
        let data = try JSONEncoder().encode(ScoreTrashOriginManifest(origins: origins))
        try data.write(to: url, options: .atomic)
        var values = URLResourceValues()
        values.isHidden = true
        var mutableURL = url
        try? mutableURL.setResourceValues(values)
    }

    func requestEmptyTrashConfirmation() {
        activeAlert = .emptyTrashConfirmation()
    }

    /// Permanently removes every item currently held in Trash after the
    /// confirmation alert has had time to dismiss.
    func emptyTrash() {
        activeAlert = nil
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 250_000_000)
            self?.performEmptyTrash()
        }
    }

    private func performEmptyTrash() {
        do {
            let urls = try fileManager.contentsOfDirectory(
                at: trashURL,
                includingPropertiesForKeys: [.isDirectoryKey],
                options: []
            )
            for url in urls {
                if url.standardizedFileURL == trashOriginsURL().standardizedFileURL { continue }
                LibraryMetadataStore.shared.deleteMetadata(domain: .scores, rootURL: rootURL, at: url)
                try fileManager.removeItem(at: url)
            }
            try writeTrashOrigins([:])
            if isInTrash(selectedFolderURL) {
                selectedFolderURL = rootURL
                isShowingTrash = false
            }
            if let selected = selectedEntryURL, isInTrash(selected) {
                selectedEntryURL = nil
            }
            setlist.removeAll { isInTrash($0) || !fileManager.fileExists(atPath: $0.path) }
            refresh()
            present("Trash emptied.")
        } catch {
            refresh()
            present("Could Not Empty Trash", message: error.localizedDescription)
        }
    }

    /// Imports a document handed to the app by iPadOS and immediately opens it.
    /// The incoming provider URL is read under file coordination and copied into
    /// the app-owned MeloScore root so the library never depends on a temporary
    /// security-scoped URL after the hand-off completes.
    func importExternalFile(from sourceURL: URL) throws {
        guard sourceURL.isFileURL, isSupportedLibraryFile(sourceURL) else {
            throw CocoaError(.fileReadUnsupportedScheme)
        }

        // Files may hand the app a URL that already points into its own
        // Documents/MeloScore directory. Open that item directly instead of
        // creating a duplicate copy in the library.
        let standardizedSource = sourceURL.standardizedFileURL
        if isInsideLibrary(standardizedSource), !isInTrash(standardizedSource), !isDirectory(standardizedSource) {
            selectedFolderURL = standardizedSource.deletingLastPathComponent()
            isShowingTrash = false
            refresh()
            selectedEntryURL = standardizedSource
            return
        }

        let reservation = try reserveExactScoreSlots(1)
        defer { releaseScoreSlots(reservation) }

        let didStartAccess = sourceURL.startAccessingSecurityScopedResource()
        defer {
            if didStartAccess { sourceURL.stopAccessingSecurityScopedResource() }
        }

        try fileManager.createDirectory(at: rootURL, withIntermediateDirectories: true)

        let coordinator = NSFileCoordinator(filePresenter: nil)
        var coordinationError: NSError?
        var copyError: Error?
        var importedURL: URL?

        coordinator.coordinate(readingItemAt: sourceURL, options: [], error: &coordinationError) { readableURL in
            let destination = uniqueDestination(for: readableURL, in: rootURL, isDirectory: false)
            do {
                try fileManager.copyItem(at: readableURL, to: destination)
                importedURL = destination
            } catch {
                try? fileManager.removeItem(at: destination)
                copyError = error
            }
        }

        if let coordinationError { throw coordinationError }
        if let copyError { throw copyError }
        guard let importedURL, fileManager.fileExists(atPath: importedURL.path) else {
            throw CocoaError(.fileReadUnknown)
        }

        selectedFolderURL = rootURL
        isShowingTrash = false
        refresh()
        selectedEntryURL = importedURL
    }

    func importFiles(_ urls: [URL]) {
        guard !isShowingTrash, !isShowingSharedSetlists, !urls.isEmpty else { return }
        guard importProgress == nil else {
            present("Import in Progress", message: "Please wait for the current import to finish.")
            return
        }

        let reservation = reserveAvailableImportSlots()
        if !reservation.isUnlimited && reservation.allowedCount == 0 {
            showReachedScoresLimit()
            return
        }

        let destinationFolder = selectedFolderURL
        let importID = UUID()
        currentImportID = importID
        importProgress = LibraryImportProgress(fraction: nil, message: "Preparing import…")

        let reportProgress: @Sendable (Double?, String) -> Void = { [weak self] fraction, message in
            Task { @MainActor [weak self] in
                guard let self, self.currentImportID == importID else { return }
                let clamped = fraction.map { min(1, max(0, $0)) }
                self.importProgress = LibraryImportProgress(fraction: clamped, message: message)
            }
        }

        // Directory enumeration and ZIP decompression can be expensive. Keep
        // those operations off the main actor and reserve the available Lite
        // slots until every selected source has been processed.
        Task { [weak self] in
            let result = await Task.detached(priority: .userInitiated) {
                ScoreLibraryImportService.importItems(
                    urls,
                    into: destinationFolder,
                    maxImportedFiles: reservation.isUnlimited ? nil : reservation.allowedCount,
                    progress: reportProgress
                )
            }.value

            guard let self else { return }
            self.releaseScoreSlots(reservation.reservedCount)
            guard self.currentImportID == importID else { return }
            self.currentImportID = nil
            self.importProgress = nil
            self.refresh()

            if result.reachedLimit {
                self.showReachedScoresLimit()
            } else if !result.failures.isEmpty {
                let summary = result.importedFiles > 0
                    ? "Imported \(result.importedFiles) file(s).\n\n" : ""
                self.present("Import Completed with Issues", message: summary + result.failures.prefix(3).joined(separator: "\n"))
            } else if result.importedFiles > 0 {
                var message = "Imported \(result.importedFiles) supported file(s)."
                if result.skippedFiles > 0 {
                    message += " Skipped \(result.skippedFiles) unsupported or over-limit file(s)."
                }
                self.present("Import Complete", message: message)
            } else if result.selectedArchivesWithoutSupportedFiles > 0 {
                self.present("No Supported Files Found", message: "The selected ZIP archive(s) do not contain supported score or document files.")
            } else {
                self.present("No Supported Files Found", message: "The selected item(s) do not contain supported score or document files. Supported formats: MSCZ, MSCX, PDF, PNG, JPG, JPEG, GIF, HEIC, TIF and TIFF.")
            }
        }
    }

    func addToSetlist(_ url: URL) {
        guard isSupportedScore(url), fileManager.fileExists(atPath: url.path), !isInTrash(url) else { return }
        guard !setlist.contains(where: { $0.standardizedFileURL == url.standardizedFileURL }) else { return }
        setlist.append(url)
    }

    func removeFromSetlist(_ url: URL) {
        setlist.removeAll { $0.standardizedFileURL == url.standardizedFileURL }
    }

    func setSetlistOrder(_ urls: [URL]) {
        setlist = urls.filter {
            isSupportedScore($0) && fileManager.fileExists(atPath: $0.path) && !isInTrash($0)
        }
    }

    func acceptDrop(_ providers: [NSItemProvider], into destination: URL, addToSetlist: Bool = false) -> Bool {
        let fileURLType = UTType.fileURL.identifier
        let candidates = providers.filter { $0.hasItemConformingToTypeIdentifier(fileURLType) }
        guard !candidates.isEmpty else { return false }

        for provider in candidates {
            provider.loadObject(ofClass: NSURL.self) { [weak self] object, error in
                guard error == nil, let nsURL = object as? NSURL else { return }
                let sourceURL = nsURL as URL
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    if addToSetlist {
                        self.receiveDropIntoSetlist(sourceURL)
                    } else {
                        self.receiveDrop(sourceURL, into: destination)
                    }
                }
            }
        }
        return true
    }


    /// Returns true only for an existing item owned by the MeloScore library
    /// that can be moved into its own Trash. This is used by the shared sidebar
    /// Trash drop router so either visible Trash target can route by item origin.
    func canMoveToTrash(_ url: URL) -> Bool {
        let target = url.standardizedFileURL
        return isInsideLibrary(target)
            && target != rootURL.standardizedFileURL
            && target != sharedSetlistsURL.standardizedFileURL
            && target != trashURL.standardizedFileURL
            && !isInTrash(target)
            && fileManager.fileExists(atPath: target.path)
    }

    /// Accepts an internal library item dragged onto a Trash drop target.
    /// External file URLs are ignored; Trash is for items already in this library.
    func acceptDropIntoTrash(_ providers: [NSItemProvider]) -> Bool {
        let fileURLType = UTType.fileURL.identifier
        let candidates = providers.filter { $0.hasItemConformingToTypeIdentifier(fileURLType) }
        guard !candidates.isEmpty, !isShowingTrash else { return false }

        for provider in candidates {
            provider.loadObject(ofClass: NSURL.self) { [weak self] object, error in
                guard error == nil, let nsURL = object as? NSURL else { return }
                let sourceURL = nsURL as URL
                Task { @MainActor [weak self] in
                    guard let self, self.canMoveToTrash(sourceURL) else { return }
                    self.moveItemsToTrash([sourceURL])
                }
            }
        }
        return true
    }

    func dragProvider(for url: URL) -> NSItemProvider {
        NSItemProvider(object: url as NSURL)
    }

    func displayName(for url: URL) -> String {
        ScoreDisplayName.forURL(url)
    }

    func isSupportedScore(_ url: URL) -> Bool {
        supportedExtensions.contains(url.pathExtension.lowercased())
    }

    func isSupportedLibraryFile(_ url: URL) -> Bool {
        supportedLibraryExtensions.contains(url.pathExtension.lowercased())
    }

    func isVisualDocument(_ url: URL) -> Bool {
        supportedDocumentExtensions.contains(url.pathExtension.lowercased())
    }

    func showNotice(_ title: String, message: String? = nil) {
        present(title, message: message)
    }

    private func present(_ title: String, message: String? = nil) {
        activeAlert = .notice(title, message: message)
    }

    private func repairLegacyScoreFilenames(in directory: URL) {
        guard let enumerator = fileManager.enumerator(
            at: directory,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        ) else { return }

        for case let source as URL in enumerator where isSupportedScore(source) {
            let correctedName = ScoreDisplayName.correctedFilenameComponent(source.lastPathComponent)
            guard correctedName != source.lastPathComponent else { continue }
            let destination = uniqueDestination(
                for: source,
                in: source.deletingLastPathComponent(),
                isDirectory: false
            )
            do {
                try fileManager.moveItem(at: source, to: destination)
                LibraryMetadataStore.shared.remapPaths(domain: .scores, rootURL: rootURL, from: source, to: destination)
                SetlistLibraryStore.remapPersistedReferences(from: source, to: destination)
            } catch {
                // Keep the original file intact if an in-use or protected file cannot be renamed.
            }
        }
    }

    private func readEntries(in folder: URL) -> [BrowserEntry] {
        guard let urls = try? fileManager.contentsOfDirectory(
            at: folder,
            includingPropertiesForKeys: [.isDirectoryKey, .isHiddenKey],
            options: [.skipsHiddenFiles]
        ) else { return [] }

        return urls.compactMap { url in
            // Shared Setlists is presented as a dedicated system row in the
            // sidebar, never as an ordinary folder in the user's Library.
            if folder.standardizedFileURL == rootURL.standardizedFileURL,
               url.standardizedFileURL == sharedSetlistsURL.standardizedFileURL { return nil }
            guard let values = try? url.resourceValues(forKeys: [.isDirectoryKey, .isHiddenKey]),
                  values.isHidden != true else { return nil }
            let directory = values.isDirectory == true
            if !directory && !isSupportedLibraryFile(url) { return nil }
            return BrowserEntry(url: url, isDirectory: directory)
        }.sorted { lhs, rhs in
            if lhs.isDirectory != rhs.isDirectory { return lhs.isDirectory && !rhs.isDirectory }

            let lhsBase = lhs.displayName
            let rhsBase = rhs.displayName
            let baseOrder = compareLibraryNames(lhsBase, rhsBase)
            if baseOrder != .orderedSame { return baseOrder == .orderedAscending }

            if !lhs.isDirectory && !rhs.isDirectory {
                let extensionOrder = compareLibraryNames(lhs.url.pathExtension, rhs.url.pathExtension)
                if extensionOrder != .orderedSame { return extensionOrder == .orderedAscending }
            }
            return compareLibraryNames(lhs.url.lastPathComponent, rhs.url.lastPathComponent) == .orderedAscending
        }
    }

    /// Uses a stable English POSIX collation so Latin filenames sort before
    /// CJK names consistently, independent of the iPad's display language.
    /// Numeric comparison keeps items such as Song 2 before Song 10.
    private func compareLibraryNames(_ lhs: String, _ rhs: String) -> ComparisonResult {
        lhs.compare(
            rhs,
            options: [.numeric, .caseInsensitive, .diacriticInsensitive, .forcedOrdering],
            range: nil,
            locale: Locale(identifier: "en_US_POSIX")
        )
    }

    private func makeFolderTree(at folder: URL, depth: Int) -> [FolderNode] {
        guard depth < 8,
              let urls = try? fileManager.contentsOfDirectory(
                at: folder,
                includingPropertiesForKeys: [.isDirectoryKey, .isHiddenKey],
                options: [.skipsHiddenFiles]
              ) else { return [] }

        return urls.compactMap { url -> FolderNode? in
            guard url.standardizedFileURL != trashURL.standardizedFileURL,
                  url.standardizedFileURL != sharedSetlistsURL.standardizedFileURL,
                  let values = try? url.resourceValues(forKeys: [.isDirectoryKey, .isHiddenKey]),
                  values.isDirectory == true,
                  values.isHidden != true else { return nil }
            return FolderNode(url: url, children: makeFolderTree(at: url, depth: depth + 1))
        }.sorted { compareLibraryNames($0.name, $1.name) == .orderedAscending }
    }

    private func receiveDropIntoSetlist(_ source: URL) {
        if isInsideLibrary(source) {
            addToSetlist(source)
            return
        }
        let didStartAccess = source.startAccessingSecurityScopedResource()
        defer { if didStartAccess { source.stopAccessingSecurityScopedResource() } }
        guard !isShowingTrash else { return }
        guard isSupportedScore(source) else {
            present("File not supported.", message: "Only MSCZ and MSCX score files can be added to the setlist.")
            return
        }
        do {
            let reservation = try reserveExactScoreSlots(1)
            defer { releaseScoreSlots(reservation) }
            let destination = uniqueDestination(for: source, in: selectedFolderURL, isDirectory: false)
            do {
                try fileManager.copyItem(at: source, to: destination)
            } catch {
                try? fileManager.removeItem(at: destination)
                throw error
            }
            refresh()
            addToSetlist(destination)
        } catch is ScoreLibraryQuotaError {
            showReachedScoresLimit()
        } catch {
            present("Could Not Add Score", message: error.localizedDescription)
        }
    }

    private func receiveDrop(_ source: URL, into destinationFolder: URL) {
        let didStartAccess = source.startAccessingSecurityScopedResource()
        defer { if didStartAccess { source.stopAccessingSecurityScopedResource() } }

        guard isInsideLibrary(destinationFolder), !isInSharedSetlists(destinationFolder) else { return }
        let sourceIsDirectory = isDirectory(source)
        let isRestoringFromTrash = isInTrash(source)
        guard source.standardizedFileURL != sharedSetlistsURL.standardizedFileURL else { return }
        if !sourceIsDirectory && !isSupportedLibraryFile(source) {
            present("File not supported.", message: "Supported files: MSCZ, MSCX, PDF, PNG, JPG, JPEG, GIF, HEIC, TIF and TIFF.")
            return
        }
        if sourceIsDirectory && isSameOrDescendant(destinationFolder, of: source) { return }

        do {
            let destination = uniqueDestination(for: source, in: destinationFolder, isDirectory: sourceIsDirectory)
            if isSharedSetlistsItem(source) {
                // Shared Scores is a read-only snapshot. Copying into My Library
                // creates new physical score files and must use the same quota.
                let sourceCount = supportedScoreFiles(at: source).count
                let reservation = reserveScoreSlots(upTo: sourceCount)
                if sourceCount > 0 && reservation.allowedCount == 0 {
                    showReachedScoresLimit()
                    return
                }
                defer { releaseScoreSlots(reservation.reservedCount) }
                let importedCount = try copyLibraryItem(source, to: destination, allowedScoreFiles: reservation.allowedCount)
                guard importedCount > 0 || sourceCount == 0 else { return }
                refresh()
                if reservation.reachedLimit {
                    showReachedScoresLimit()
                } else {
                    present("Copied to My Library", message: destination.lastPathComponent)
                }
            } else if isInsideLibrary(source) {
                guard source.deletingLastPathComponent().standardizedFileURL != destinationFolder.standardizedFileURL else { return }
                try fileManager.moveItem(at: source, to: destination)
                LibraryMetadataStore.shared.remapPaths(domain: .scores, rootURL: rootURL, from: source.standardizedFileURL, to: destination.standardizedFileURL)
                SetlistLibraryStore.remapPersistedReferences(from: source.standardizedFileURL, to: destination.standardizedFileURL)
                remapTrackedURLs(from: source.standardizedFileURL, to: destination.standardizedFileURL)
                if isRestoringFromTrash {
                    var origins = readTrashOrigins()
                    origins.removeValue(forKey: source.lastPathComponent)
                    try writeTrashOrigins(origins)
                }
                refresh()
            } else {
                guard !sourceIsDirectory else { return }
                let reservation = try reserveExactScoreSlots(1)
                defer { releaseScoreSlots(reservation) }
                do {
                    try fileManager.copyItem(at: source, to: destination)
                } catch {
                    try? fileManager.removeItem(at: destination)
                    throw error
                }
                refresh()
            }
        } catch is ScoreLibraryQuotaError {
            showReachedScoresLimit()
        } catch {
            present("Could Not Transfer Item", message: error.localizedDescription)
        }

    }

    private func remapTrackedURLs(from oldURL: URL, to newURL: URL) {
        selectedFolderURL = remappedURL(selectedFolderURL, from: oldURL, to: newURL) ?? selectedFolderURL
        if let selected = selectedEntryURL {
            selectedEntryURL = remappedURL(selected, from: oldURL, to: newURL)
        }
        setlist = setlist.compactMap { remappedURL($0, from: oldURL, to: newURL) }
    }

    private func remappedURL(_ candidate: URL, from oldURL: URL, to newURL: URL) -> URL? {
        let oldPath = oldURL.standardizedFileURL.path
        let candidatePath = candidate.standardizedFileURL.path
        guard candidatePath == oldPath || candidatePath.hasPrefix(oldPath + "/") else { return candidate }
        let suffix = String(candidatePath.dropFirst(oldPath.count))
        return URL(fileURLWithPath: newURL.standardizedFileURL.path + suffix)
    }

    private func topLevelUniqueURLs(_ urls: [URL]) -> [URL] {
        let unique = Dictionary(grouping: urls, by: { $0.standardizedFileURL.path })
            .compactMap { $0.value.first }
            .sorted { $0.standardizedFileURL.path.count < $1.standardizedFileURL.path.count }
        var result: [URL] = []
        for candidate in unique {
            if result.contains(where: { isSameOrDescendant(candidate, of: $0) }) { continue }
            result.append(candidate.standardizedFileURL)
        }
        return result
    }

    private func uniqueDestination(for source: URL, in folder: URL, isDirectory: Bool) -> URL {
        let preferredName = isDirectory
            ? source.lastPathComponent
            : ScoreDisplayName.correctedFilenameComponent(source.lastPathComponent)
        let first = folder.appendingPathComponent(preferredName, isDirectory: isDirectory)
        if !fileManager.fileExists(atPath: first.path) { return first }
        let ext = isDirectory ? "" : source.pathExtension
        let base = isDirectory ? source.lastPathComponent : URL(fileURLWithPath: preferredName).deletingPathExtension().lastPathComponent
        for number in 2...9999 {
            let filename = ext.isEmpty ? "\(base) \(number)" : "\(base) \(number).\(ext)"
            let candidate = folder.appendingPathComponent(filename, isDirectory: isDirectory)
            if !fileManager.fileExists(atPath: candidate.path) { return candidate }
        }
        return folder.appendingPathComponent(UUID().uuidString + (ext.isEmpty ? "" : ".\(ext)"), isDirectory: isDirectory)
    }

    private func isValidItemName(_ name: String) -> Bool {
        !name.isEmpty && name != "." && name != ".." && !name.contains("/") && !name.contains("\\")
    }

    private func isDirectory(_ url: URL) -> Bool {
        (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true
    }

    private func isInsideLibrary(_ url: URL) -> Bool {
        let rootPath = rootURL.standardizedFileURL.path
        let path = url.standardizedFileURL.path
        return path == rootPath || path.hasPrefix(rootPath + "/")
    }

    private func isInTrash(_ url: URL) -> Bool {
        isSameOrDescendant(url, of: trashURL)
    }

    private func isInSharedSetlists(_ url: URL) -> Bool {
        isSameOrDescendant(url, of: sharedSetlistsURL)
    }

    private func isSameOrDescendant(_ candidate: URL, of parent: URL) -> Bool {
        let parentPath = parent.standardizedFileURL.path
        let candidatePath = candidate.standardizedFileURL.path
        return candidatePath == parentPath || candidatePath.hasPrefix(parentPath + "/")
    }

}

/// Performs recursive folder and general ZIP imports without blocking SwiftUI's
/// main actor. Only file formats understood by the MeloScore library are copied.
private enum ScoreLibraryImportService {
    struct ImportResult: Sendable {
        var importedFiles = 0
        var skippedFiles = 0
        var selectedArchivesWithoutSupportedFiles = 0
        var reachedLimit = false
        var failures: [String] = []
    }

    private static let supportedExtensions: Set<String> = [
        "mscz", "mscx", "pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"
    ]

    static func importItems(
        _ sources: [URL],
        into destinationFolder: URL,
        maxImportedFiles: Int?,
        progress: @escaping @Sendable (Double?, String) -> Void
    ) -> ImportResult {
        var result = ImportResult()
        let fileManager = FileManager.default
        let orderedSources = sources.sorted {
            let left = $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent)
            return left == .orderedSame ? $0.standardizedFileURL.path < $1.standardizedFileURL.path : left == .orderedAscending
        }
        let sourceCount = max(1, orderedSources.count)
        var remainingCapacity = maxImportedFiles

        for (sourceIndex, source) in orderedSources.enumerated() {
            let reportSourceProgress: (Double?, String) -> Void = { localFraction, message in
                guard let localFraction else {
                    progress(nil, message)
                    return
                }
                let overall = (Double(sourceIndex) + min(1, max(0, localFraction))) / Double(sourceCount)
                progress(overall, message)
            }

            if let remainingCapacity, remainingCapacity <= 0 {
                result.reachedLimit = true
                result.skippedFiles += 1
                reportSourceProgress(1, "Skipped \(source.lastPathComponent): score library limit reached")
                continue
            }

            reportSourceProgress(nil, "Checking \(source.lastPathComponent)…")
            let didStartAccess = source.startAccessingSecurityScopedResource()
            defer {
                if didStartAccess { source.stopAccessingSecurityScopedResource() }
            }

            do {
                let values = try? source.resourceValues(forKeys: [.isDirectoryKey, .isRegularFileKey])
                let imported: ImportResult
                if values?.isDirectory == true || source.hasDirectoryPath {
                    imported = try importFolder(
                        source,
                        into: destinationFolder,
                        maxImportedFiles: remainingCapacity,
                        progress: reportSourceProgress
                    )
                } else if source.pathExtension.lowercased() == "zip" {
                    imported = try importZIP(
                        source,
                        into: destinationFolder,
                        maxImportedFiles: remainingCapacity,
                        progress: reportSourceProgress
                    )
                } else if supportedExtensions.contains(source.pathExtension.lowercased()) {
                    try fileManager.createDirectory(at: destinationFolder, withIntermediateDirectories: true)
                    let destination = uniqueFileURL(for: source.lastPathComponent, in: destinationFolder)
                    try coordinatedCopy(from: source, to: destination)
                    imported = ImportResult(importedFiles: 1)
                    reportSourceProgress(1, "Imported \(source.lastPathComponent)")
                } else {
                    imported = ImportResult(skippedFiles: 1)
                    reportSourceProgress(1, "Skipped \(source.lastPathComponent)")
                }

                result.importedFiles += imported.importedFiles
                result.skippedFiles += imported.skippedFiles
                result.selectedArchivesWithoutSupportedFiles += imported.selectedArchivesWithoutSupportedFiles
                result.reachedLimit = result.reachedLimit || imported.reachedLimit
                selfDecrementCapacity(&remainingCapacity, by: imported.importedFiles)
            } catch {
                result.failures.append("\(source.lastPathComponent): \(error.localizedDescription)")
                reportSourceProgress(1, "Could not import \(source.lastPathComponent)")
            }
        }
        return result
    }

    private static func selfDecrementCapacity(_ capacity: inout Int?, by importedCount: Int) {
        guard let current = capacity else { return }
        capacity = max(0, current - importedCount)
    }

    private static func importFolder(
        _ source: URL,
        into destinationFolder: URL,
        maxImportedFiles: Int?,
        progress: @escaping (Double?, String) -> Void
    ) throws -> ImportResult {
        var coordinationError: NSError?
        var importError: Error?
        var result = ImportResult()
        let coordinator = NSFileCoordinator(filePresenter: nil)

        progress(nil, "Scanning folder \(source.lastPathComponent)…")
        coordinator.coordinate(readingItemAt: source, options: [], error: &coordinationError) { readableURL in
            do {
                let fileManager = FileManager.default
                let keys: [URLResourceKey] = [.isDirectoryKey, .isRegularFileKey, .isSymbolicLinkKey]
                guard let enumerator = fileManager.enumerator(
                    at: readableURL,
                    includingPropertiesForKeys: keys,
                    options: [.skipsHiddenFiles]
                ) else {
                    throw CocoaError(.fileReadUnknown)
                }

                var supportedFiles: [(relativePath: String, url: URL)] = []
                var unsupportedCount = 0
                for case let fileURL as URL in enumerator {
                    let values = try? fileURL.resourceValues(forKeys: Set(keys))
                    if values?.isDirectory == true || values?.isSymbolicLink == true { continue }
                    guard values?.isRegularFile == true else { continue }
                    if supportedExtensions.contains(fileURL.pathExtension.lowercased()) {
                        let relativePath = String(fileURL.path.dropFirst(readableURL.path.count))
                            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
                        guard !relativePath.isEmpty else { continue }
                        supportedFiles.append((relativePath, fileURL))
                    } else {
                        unsupportedCount += 1
                    }
                }

                result.skippedFiles = unsupportedCount
                let orderedSupportedFiles = supportedFiles.sorted {
                    $0.relativePath.localizedStandardCompare($1.relativePath) == .orderedSame
                        ? $0.relativePath < $1.relativePath
                        : $0.relativePath.localizedStandardCompare($1.relativePath) == .orderedAscending
                }
                let admittedFiles = maxImportedFiles.map { Array(orderedSupportedFiles.prefix(max(0, $0))) } ?? orderedSupportedFiles
                if admittedFiles.count < orderedSupportedFiles.count {
                    result.reachedLimit = true
                    result.skippedFiles += orderedSupportedFiles.count - admittedFiles.count
                }
                guard !admittedFiles.isEmpty else {
                    progress(1, orderedSupportedFiles.isEmpty ? "No supported files in \(source.lastPathComponent)" : "Score library limit reached")
                    return
                }

                let rootName = readableURL.lastPathComponent.isEmpty ? "Imported Folder" : readableURL.lastPathComponent
                let targetRoot = uniqueDirectoryURL(named: rootName, in: destinationFolder)
                try fileManager.createDirectory(at: targetRoot, withIntermediateDirectories: true)
                progress(0.05, "Importing folder \(rootName)…")
                do {
                    result.importedFiles = try copyFiles(
                        admittedFiles.map { ($0.relativePath, .file($0.url)) },
                        into: targetRoot,
                        progress: { fraction in
                            progress(0.05 + fraction * 0.95, "Importing folder \(rootName)…")
                        }
                    )
                } catch {
                    try? fileManager.removeItem(at: targetRoot)
                    throw error
                }
            } catch {
                importError = error
            }
        }

        if let coordinationError { throw coordinationError }
        if let importError { throw importError }
        return result
    }

    private enum ImportPayload {
        case file(URL)
        case data(Data)
    }

    private static func importZIP(
        _ source: URL,
        into destinationFolder: URL,
        maxImportedFiles: Int?,
        progress: @escaping (Double?, String) -> Void
    ) throws -> ImportResult {
        progress(nil, "Reading ZIP \(source.lastPathComponent)…")
        let archive = try coordinatedData(from: source)
        guard try NativeZIPExtractor.containsFiles(from: archive, matchingFileExtensions: supportedExtensions) else {
            progress(1, "No supported files in \(source.lastPathComponent)")
            return ImportResult(selectedArchivesWithoutSupportedFiles: 1)
        }

        progress(0.20, "Extracting ZIP \(source.lastPathComponent)…")
        let extractedFiles = try NativeZIPExtractor.extract(
            from: archive,
            requireScoreXML: false,
            matchingFileExtensions: supportedExtensions,
            progress: { fraction in
                progress(0.20 + fraction * 0.35, "Extracting ZIP \(source.lastPathComponent)…")
            }
        )
        guard !extractedFiles.isEmpty else {
            progress(1, "No supported files in \(source.lastPathComponent)")
            return ImportResult(selectedArchivesWithoutSupportedFiles: 1)
        }

        let baseName = source.deletingPathExtension().lastPathComponent
        let files = removingRedundantArchiveRoot(from: extractedFiles, matching: baseName)
        let allOrderedFiles = files.keys.sorted().compactMap { key -> (String, ImportPayload)? in
            guard let data = files[key] else { return nil }
            return (key, .data(data))
        }
        let orderedFiles = maxImportedFiles.map { Array(allOrderedFiles.prefix(max(0, $0))) } ?? allOrderedFiles
        let omittedCount = allOrderedFiles.count - orderedFiles.count
        var result = ImportResult()
        if omittedCount > 0 {
            result.reachedLimit = true
            result.skippedFiles = omittedCount
        }
        guard !orderedFiles.isEmpty else {
            progress(1, "Score library limit reached")
            return result
        }

        // Do not create an empty archive folder when the quota admits no files.
        let targetRoot = uniqueDirectoryURL(named: baseName.isEmpty ? "Imported ZIP" : baseName, in: destinationFolder)
        try FileManager.default.createDirectory(at: targetRoot, withIntermediateDirectories: true)
        progress(0.55, "Writing files from \(source.lastPathComponent)…")
        do {
            result.importedFiles = try copyFiles(orderedFiles, into: targetRoot) { fraction in
                progress(0.55 + fraction * 0.45, "Importing ZIP \(source.lastPathComponent)…")
            }
        } catch {
            try? FileManager.default.removeItem(at: targetRoot)
            throw error
        }
        return result
    }

    /// If the ZIP already contains a single root directory with the same name
    /// as the archive, drop that duplicate path component. This avoids layouts
    /// such as MeloScore/Archive/Archive/Song.pdf while preserving other paths.
    private static func removingRedundantArchiveRoot(
        from files: [String: Data],
        matching archiveName: String
    ) -> [String: Data] {
        guard !archiveName.isEmpty, !files.isEmpty else { return files }
        let topLevelComponents = Set(files.keys.compactMap { path -> String? in
            let parts = path.split(separator: "/", omittingEmptySubsequences: true)
            guard parts.count >= 2 else { return nil }
            return String(parts[0])
        })
        guard topLevelComponents.count == 1,
              let rootName = topLevelComponents.first,
              rootName.compare(archiveName, options: [.caseInsensitive, .diacriticInsensitive], locale: Locale(identifier: "en_US_POSIX")) == .orderedSame else {
            return files
        }

        let prefix = rootName + "/"
        var flattened: [String: Data] = [:]
        for (path, data) in files {
            guard path.hasPrefix(prefix) else { return files }
            let remainder = String(path.dropFirst(prefix.count))
            guard !remainder.isEmpty else { return files }
            flattened[remainder] = data
        }
        return flattened.isEmpty ? files : flattened
    }

    /// Coordinates reads from Files/iCloud/document-provider URLs before copying or
    /// loading their contents. This is important for security-scoped provider files.
    private static func coordinatedCopy(from source: URL, to destination: URL) throws {
        let coordinator = NSFileCoordinator(filePresenter: nil)
        var coordinationError: NSError?
        var copyError: Error?
        coordinator.coordinate(readingItemAt: source, options: [], error: &coordinationError) { readableURL in
            do {
                try FileManager.default.copyItem(at: readableURL, to: destination)
            } catch {
                try? FileManager.default.removeItem(at: destination)
                copyError = error
            }
        }
        if let coordinationError { throw coordinationError }
        if let copyError { throw copyError }
    }

    private static func coordinatedData(from source: URL) throws -> Data {
        let coordinator = NSFileCoordinator(filePresenter: nil)
        var coordinationError: NSError?
        var readError: Error?
        var data: Data?
        coordinator.coordinate(readingItemAt: source, options: [], error: &coordinationError) { readableURL in
            do {
                data = try Data(contentsOf: readableURL, options: [.mappedIfSafe])
            } catch {
                readError = error
            }
        }
        if let coordinationError { throw coordinationError }
        if let readError { throw readError }
        guard let data else { throw CocoaError(.fileReadUnknown) }
        return data
    }

    /// Writes supported files into an already-created root folder, creating only
    /// the parent directories needed by those files and preserving their paths.
    private static func copyFiles(
        _ files: [(String, ImportPayload)],
        into root: URL,
        progress: ((Double) -> Void)? = nil
    ) throws -> Int {
        let fileManager = FileManager.default
        var directoryLookup: [String: URL] = ["": root]
        var importedCount = 0
        let totalCount = max(1, files.count)

        for (index, entry) in files.enumerated() {
            let (relativePath, payload) = entry
            let components = relativePath.split(separator: "/").map(String.init)
            guard let filename = components.last,
                  !components.isEmpty,
                  components.allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." && !$0.contains(":") && !$0.contains("\\") }) else {
                progress?(Double(index + 1) / Double(totalCount))
                continue
            }

            var parentKey = ""
            var parentURL = root
            for component in components.dropLast() {
                parentKey = parentKey.isEmpty ? component : parentKey + "/" + component
                if let existing = directoryLookup[parentKey] {
                    parentURL = existing
                    continue
                }
                let directoryURL = uniqueDirectoryURL(named: component, in: parentURL)
                try fileManager.createDirectory(at: directoryURL, withIntermediateDirectories: false)
                directoryLookup[parentKey] = directoryURL
                parentURL = directoryURL
            }

            let destination = uniqueFileURL(for: filename, in: parentURL)
            switch payload {
            case .file(let sourceURL):
                try fileManager.copyItem(at: sourceURL, to: destination)
            case .data(let data):
                try data.write(to: destination, options: .atomic)
            }
            importedCount += 1
            progress?(Double(index + 1) / Double(totalCount))
        }
        return importedCount
    }

    private static func uniqueDirectoryURL(named rawName: String, in parent: URL) -> URL {
        let fileManager = FileManager.default
        let preferred = rawName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Imported Folder" : rawName
        let first = parent.appendingPathComponent(preferred, isDirectory: true)
        if !fileManager.fileExists(atPath: first.path) { return first }
        for number in 2...9999 {
            let candidate = parent.appendingPathComponent("\(preferred) \(number)", isDirectory: true)
            if !fileManager.fileExists(atPath: candidate.path) { return candidate }
        }
        return parent.appendingPathComponent(UUID().uuidString, isDirectory: true)
    }

    private static func uniqueFileURL(for rawName: String, in parent: URL) -> URL {
        let fileManager = FileManager.default
        let preferredName = ScoreDisplayName.correctedFilenameComponent(rawName)
        let first = parent.appendingPathComponent(preferredName, isDirectory: false)
        if !fileManager.fileExists(atPath: first.path) { return first }
        let ext = URL(fileURLWithPath: preferredName).pathExtension
        let base = URL(fileURLWithPath: preferredName).deletingPathExtension().lastPathComponent
        for number in 2...9999 {
            let filename = ext.isEmpty ? "\(base) \(number)" : "\(base) \(number).\(ext)"
            let candidate = parent.appendingPathComponent(filename, isDirectory: false)
            if !fileManager.fileExists(atPath: candidate.path) { return candidate }
        }
        return parent.appendingPathComponent(UUID().uuidString + (ext.isEmpty ? "" : ".\(ext)"), isDirectory: false)
    }
}
