import SwiftUI
import UIKit
import UniformTypeIdentifiers

private struct SetlistEditorRoute: Identifiable {
    let id = UUID()
    let url: URL?
}

private struct SetlistPersonalCopyRoute: Identifiable {
    let id = UUID()
    let sourceURL: URL
}

struct SetlistBrowserView: View {
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    @EnvironmentObject private var scoreLibrary: ScoreLibraryStore
    @EnvironmentObject private var incomingDocumentRouter: IncomingDocumentRouter

    @State private var setlistEditor: SetlistEditorRoute?
    @State private var showingNewFolderPrompt = false
    @State private var showingEmptyTrashConfirmation = false
    @State private var newFolderName = ""
    @State private var isMultiSelecting = false
    @State private var selectedItemIDs: Set<String> = []
    @State private var revealedSwipeItemID: String?
    @State private var showingImportPicker = false
    @State private var showingImportConfirmation = false
    @State private var pendingImportURL: URL?
    @State private var pendingImportPreview: SetlistSharingService.Preview?
    @State private var shareFile: ShareableSetlistFile?
    @State private var personalCopyDestinationRoute: SetlistPersonalCopyRoute?
    @State private var renamingFolderURL: URL?
    @State private var renameFolderName = ""

    private var selectedURLs: [URL] {
        setlistLibrary.entries.filter { selectedItemIDs.contains($0.id) }.map(\.url)
    }

    var body: some View {
        VStack(spacing: 0) {
            header
            Divider()
            if setlistLibrary.entries.isEmpty {
                emptyState
            } else {
                ScrollView {
                    LazyVStack(spacing: 10) {
                        ForEach(setlistLibrary.entries) { entry in
                            setlistRow(entry)
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.top, 8)
                    .padding(.bottom, 20)
                }
            }
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
            // Dropping onto the Trash browser's empty/content area restores to
            // the Setlist root. To restore into a nested folder, drop onto its
            // folder row in the sidebar tree instead.
            let destination = setlistLibrary.isShowingTrash
                ? setlistLibrary.rootURL
                : setlistLibrary.selectedFolderURL
            return setlistLibrary.acceptDrop(providers, into: destination)
        }
        .onChange(of: setlistLibrary.selectedFolderURL) { _, _ in
            isMultiSelecting = false
            selectedItemIDs.removeAll()
            revealedSwipeItemID = nil
        }
        .onChange(of: setlistLibrary.entries.map(\.id)) { _, ids in
            let currentIDs = Set(ids)
            selectedItemIDs.formIntersection(currentIDs)
            if let revealedSwipeItemID, !currentIDs.contains(revealedSwipeItemID) {
                self.revealedSwipeItemID = nil
            }
        }
        .sheet(item: $setlistEditor) { route in
            SetlistEditorSheet(setlistURL: route.url, store: setlistLibrary) { name, tracks, editingURL in
                return setlistLibrary.saveSetlist(named: name, tracks: tracks, editingURL: editingURL)
            }
            .environmentObject(scoreLibrary)
            .presentationDetents([.large])
            .presentationDragIndicator(.hidden)
        }
        .sheet(item: $shareFile) { item in
            SetlistShareActivityView(activityItems: [item.url])
                .presentationDetents([.medium, .large])
        }
        .sheet(item: $personalCopyDestinationRoute) { route in
            SetlistPersonalCopyDestinationSheet(sourceURL: route.sourceURL, rootURL: setlistLibrary.rootURL)
                .environmentObject(setlistLibrary)
                .environmentObject(scoreLibrary)
                .presentationDetents([.large])
                .presentationDragIndicator(.hidden)
        }
        .background {
            if showingImportPicker {
                SetlistBundleDocumentPicker(
                    isPresented: $showingImportPicker,
                    onPick: { urls in
                        handleSetlistBundleSelection(.success(urls))
                    },
                    onCancel: { showingImportPicker = false }
                )
                .frame(width: 0, height: 0)
            }
        }
        .onAppear {
            consumeIncomingSetlistBundleIfNeeded()
        }
        .onChange(of: incomingDocumentRouter.request?.id) { _, _ in
            consumeIncomingSetlistBundleIfNeeded()
        }
        .alert("Import Shared Setlist?", isPresented: $showingImportConfirmation) {
            Button("Cancel", role: .cancel) { discardPendingImport() }
            Button("Import") { importPendingSetlistBundle() }
        } message: {
            if let preview = pendingImportPreview {
                Text("\(preview.setlistName)\n\(preview.trackCount) score(s)\n\(preview.annotationCount > 0 ? "Includes \(preview.annotationCount) handwritten page(s)." : "No handwriting included.")\nA separate local copy will be created. Existing scores and Setlists will not be overwritten.")
            }
        }
        .alert("New Folder", isPresented: $showingNewFolderPrompt) {
            TextField("Folder Name", text: $newFolderName)
                .textInputAutocapitalization(.words)
                .autocorrectionDisabled()
            Button("Cancel", role: .cancel) { newFolderName = "" }
            Button("Create") {
                if !setlistLibrary.createFolder(named: newFolderName) {
                    scoreLibrary.showNotice("Could Not Create Folder", message: "Enter a valid name and make sure it does not already exist.")
                }
                newFolderName = ""
            }
        }
        .alert("Rename Folder", isPresented: Binding(
            get: { renamingFolderURL != nil },
            set: { if !$0 { renamingFolderURL = nil; renameFolderName = "" } }
        )) {
            TextField("Folder Name", text: $renameFolderName)
                .textInputAutocapitalization(.words)
                .autocorrectionDisabled()
            Button("Cancel", role: .cancel) {
                renamingFolderURL = nil
                renameFolderName = ""
            }
            Button("Rename") {
                if let folderURL = renamingFolderURL,
                   !setlistLibrary.renameFolder(folderURL, to: renameFolderName) {
                    scoreLibrary.showNotice("Could Not Rename Folder", message: "Enter a valid name and make sure it does not already exist.")
                }
                renamingFolderURL = nil
                renameFolderName = ""
            }
        }
        .alert("Empty Setlist Trash?", isPresented: $showingEmptyTrashConfirmation) {
            Button("Cancel", role: .cancel) { }
            Button("Empty Trash", role: .destructive) { setlistLibrary.emptyTrash() }
        } message: {
            Text("This permanently removes setlist folders and setlist documents. Original MeloScore files will not be deleted.")
        }
        .alert("Move Setlist to Trash?", isPresented: Binding(
            get: { setlistLibrary.pendingTrashRequest != nil },
            set: { isPresented in
                if !isPresented, setlistLibrary.pendingTrashRequest != nil {
                    _ = setlistLibrary.resolvePendingTrashRequest(includeSharedScores: false)
                }
            }
        )) {
            Button("Yes", role: .destructive) {
                let sharedFolders = setlistLibrary.resolvePendingTrashRequest(includeSharedScores: true)
                scoreLibrary.moveItemsToTrash(sharedFolders)
            }
            Button("No", role: .cancel) {
                _ = setlistLibrary.resolvePendingTrashRequest(includeSharedScores: false)
            }
        } message: {
            Text("Do you also want to move the shared scores to Trash?")
        }
    }

    private var header: some View {
        HStack(spacing: 12) {
            if canNavigateToParentFolder {
                iconButton("chevron.left", title: "Go to Parent Folder") {
                    setlistLibrary.selectFolder(setlistLibrary.selectedFolderURL.deletingLastPathComponent())
                }
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(headerTitle)
                    .font(.title2.weight(.semibold))
                    .lineLimit(1)
                Text(breadcrumbText)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            Spacer(minLength: 12)

            if setlistLibrary.isShowingTrash {
                if isMultiSelecting {
                    Button("Cancel") {
                        isMultiSelecting = false
                        selectedItemIDs.removeAll()
                    }
                    .buttonStyle(.bordered)

                    iconButton("arrow.uturn.backward", title: selectedItemIDs.isEmpty ? "Select Items to Restore" : "Restore Selected Setlist Items") {
                        guard !selectedURLs.isEmpty else { return }
                        setlistLibrary.restoreFromTrash(selectedURLs)
                        isMultiSelecting = false
                        selectedItemIDs.removeAll()
                    }
                    .disabled(selectedItemIDs.isEmpty)
                } else {
                    iconButton("trash.slash", title: "Empty Setlist Trash", tint: .red) {
                        showingEmptyTrashConfirmation = true
                    }
                    .disabled(setlistLibrary.trashItemCount == 0)

                    iconButton("arrow.uturn.backward", title: "Restore Setlist Items") {
                        isMultiSelecting = true
                        selectedItemIDs.removeAll()
                    }
                    .disabled(setlistLibrary.trashItemCount == 0)
                }
            } else if isMultiSelecting {
                Button("Cancel") {
                    isMultiSelecting = false
                    selectedItemIDs.removeAll()
                }
                .buttonStyle(.bordered)

                iconButton("trash.fill", title: selectedItemIDs.isEmpty ? "Select Items" : "Move Selected Items to Setlist Trash", tint: .red) {
                    guard !selectedURLs.isEmpty else { return }
                    setlistLibrary.requestMoveToTrash(selectedURLs)
                    isMultiSelecting = false
                    selectedItemIDs.removeAll()
                }
                .disabled(selectedItemIDs.isEmpty)
            } else if setlistLibrary.isShowingSharedSetlists {
                iconButton("folder.badge.plus", title: "Create Folder") {
                    newFolderName = ""
                    showingNewFolderPrompt = true
                }
                iconButton("trash.fill", title: "Select Items to Move to Setlist Trash", tint: .red) {
                    isMultiSelecting = true
                }
            } else {
                iconButton("square.and.arrow.down", title: "Import Shared Setlist") {
                    showingImportPicker = true
                }
                iconButton("folder.badge.plus", title: "Add Folder") {
                    newFolderName = ""
                    showingNewFolderPrompt = true
                }
                iconButton("plus", title: "Add Setlist") {
                    setlistEditor = SetlistEditorRoute(url: nil)
                }
                iconButton("trash.fill", title: "Select Items to Move to Setlist Trash", tint: .red) {
                    isMultiSelecting = true
                }
            }
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 16)
    }

    private var canNavigateToParentFolder: Bool {
        let root = setlistLibrary.isShowingTrash ? setlistLibrary.trashURL
            : (setlistLibrary.isShowingSharedSetlists ? setlistLibrary.sharedSetlistsURL : setlistLibrary.rootURL)
        return setlistLibrary.selectedFolderURL.standardizedFileURL != root.standardizedFileURL
    }

    private var headerTitle: String {
        if setlistLibrary.isShowingTrash { return "Trash" }
        if setlistLibrary.isShowingSharedSetlists,
           setlistLibrary.selectedFolderURL.standardizedFileURL == setlistLibrary.sharedSetlistsURL.standardizedFileURL {
            return "Shared Setlists"
        }
        if setlistLibrary.selectedFolderURL.standardizedFileURL == setlistLibrary.rootURL.standardizedFileURL {
            return "My Setlists"
        }
        return setlistLibrary.selectedFolderURL.lastPathComponent
    }

    private var breadcrumbText: String {
        if setlistLibrary.isShowingTrash {
            let trash = setlistLibrary.trashURL.standardizedFileURL.path
            let current = setlistLibrary.selectedFolderURL.standardizedFileURL.path
            if current == trash { return "Deleted Setlists" }
            return "Trash  ›  " + current.replacingOccurrences(of: trash + "/", with: "").replacingOccurrences(of: "/", with: "  ›  ")
        }
        if setlistLibrary.isShowingSharedSetlists {
            let sharedRoot = setlistLibrary.sharedSetlistsURL.standardizedFileURL.path
            let current = setlistLibrary.selectedFolderURL.standardizedFileURL.path
            if current == sharedRoot { return "Imported from Shared Setlists" }
            return "Shared Setlists  ›  " + current.replacingOccurrences(of: sharedRoot + "/", with: "").replacingOccurrences(of: "/", with: "  ›  ")
        }
        let root = setlistLibrary.rootURL.standardizedFileURL.path
        let current = setlistLibrary.selectedFolderURL.standardizedFileURL.path
        if current == root { return "My Setlists" }
        return "My Setlists  ›  " + current.replacingOccurrences(of: root + "/", with: "").replacingOccurrences(of: "/", with: "  ›  ")
    }

    private var emptyState: some View {
        VStack(spacing: 12) {
            Image(systemName: setlistLibrary.isShowingTrash ? "trash" : (setlistLibrary.isShowingSharedSetlists ? "folder.badge.person.crop" : "music.note.list"))
                .font(.system(size: setlistLibrary.isShowingTrash ? 48 : 38, weight: .light))
                .foregroundStyle(.tertiary)
            Text(setlistLibrary.isShowingTrash ? "Trash is Empty" : (setlistLibrary.isShowingSharedSetlists ? "No Shared Setlists Here" : "This Setlist Folder is Empty"))
                .font(setlistLibrary.isShowingTrash ? .title3.weight(.medium) : .headline)
                .foregroundStyle(.secondary)
            if setlistLibrary.isShowingTrash {
                Text("Items you move to Trash will appear here until permanently deleted.")
                    .font(.subheadline)
                    .foregroundStyle(.tertiary)
                    .multilineTextAlignment(.center)
            } else if !setlistLibrary.isShowingSharedSetlists {
                Text("Add a folder, create a setlist, or drag setlists here.")
                    .font(.subheadline)
                    .foregroundStyle(.tertiary)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func setlistRow(_ entry: SetlistBrowserEntry) -> some View {
        let isSelected = selectedItemIDs.contains(entry.id)
        let isSetlistDocument = setlistLibrary.isSetlistDocument(entry.url)

        return SetlistBrowserListRow(
            entry: entry,
            isMultiSelecting: isMultiSelecting,
            isSelected: isSelected,
            isTrashRevealed: Binding(
                get: { revealedSwipeItemID == entry.id },
                set: { revealed in
                    if revealed {
                        revealedSwipeItemID = entry.id
                    } else if revealedSwipeItemID == entry.id {
                        revealedSwipeItemID = nil
                    }
                }
            ),
            onActivate: {
                if isMultiSelecting {
                    if isSelected { selectedItemIDs.remove(entry.id) }
                    else { selectedItemIDs.insert(entry.id) }
                } else if entry.isDirectory {
                    setlistLibrary.selectFolder(entry.url)
                } else if isSetlistDocument, !setlistLibrary.isShowingTrash {
                    let availableScores = setlistLibrary.setlistScoreURLs(for: entry.url).filter {
                        FileManager.default.fileExists(atPath: $0.path)
                    }
                    if availableScores.isEmpty {
                        let savedCount = setlistLibrary.trackSummaries(for: entry.url).count
                        let message = savedCount > 0
                            ? "This Setlist still contains \(savedCount) saved reference(s), but the original files could not be located. The references have been retained; use Edit to review them."
                            : "This Setlist has no saved score files."
                        scoreLibrary.showNotice("No Available Score Files", message: message)
                    } else {
                        _ = setlistLibrary.setlistIdentity(for: entry.url)
                        setlistLibrary.selectedSetlistURL = entry.url
                    }
                } else if !isSetlistDocument, !setlistLibrary.isShowingTrash,
                          let source = setlistLibrary.sourceURL(for: entry) {
                    if FileManager.default.fileExists(atPath: source.path) {
                        scoreLibrary.selectedEntryURL = source
                    } else {
                        scoreLibrary.showNotice("Score Not Found", message: "The original MeloScore file may have been moved or deleted.")
                    }
                }
            },
            isSharedCollection: setlistLibrary.isShowingSharedSetlists,
            onEditSetlist: {
                if setlistLibrary.canEditSetlist(at: entry.url) {
                    setlistEditor = SetlistEditorRoute(url: entry.url)
                }
            },
            onPersonalCopy: {
                // Present the destination picker with its source URL as one atomic
                // identifiable route. This avoids an empty sheet while a separate
                // optional source URL and Boolean presentation state update.
                personalCopyDestinationRoute = SetlistPersonalCopyRoute(sourceURL: entry.url)
            },
            onRenameFolder: {
                renamingFolderURL = entry.url
                renameFolderName = entry.url.lastPathComponent
            },
            onShareSetlist: { includeAnnotations in
                do {
                    let bundleURL = try setlistLibrary.exportSetlistBundle(at: entry.url, includeAnnotations: includeAnnotations)
                    shareFile = ShareableSetlistFile(url: bundleURL)
                } catch {
                    scoreLibrary.showNotice("Could Not Share Setlist", message: error.localizedDescription)
                }
            }
        )
    }

    private func consumeIncomingSetlistBundleIfNeeded() {
        guard let request = incomingDocumentRouter.request,
              request.url.pathExtension.lowercased() == "msset" else { return }

        handleSetlistBundleURL(request.url)
        incomingDocumentRouter.clear(request.id)
    }

    private func handleSetlistBundleSelection(_ result: Result<[URL], Error>) {
        switch result {
        case .failure(let error):
            scoreLibrary.showNotice("Could Not Open Setlist Bundle", message: error.localizedDescription)
        case .success(let urls):
            guard let sourceURL = urls.first else { return }
            handleSetlistBundleURL(sourceURL)
        }
    }

    /// Copies a provider-owned Setlist bundle into a local temporary URL before
    /// previewing it. NSFileCoordinator is important for iCloud Drive and other
    /// File Provider locations, where the source may be downloading or moving.
    private func handleSetlistBundleURL(_ sourceURL: URL) {
        let hasAccess = sourceURL.startAccessingSecurityScopedResource()
        defer {
            if hasAccess { sourceURL.stopAccessingSecurityScopedResource() }
        }

        let destination = FileManager.default.temporaryDirectory
            .appendingPathComponent("Incoming-\(UUID().uuidString).MSSET")
        var coordinationError: NSError?
        var copyError: Error?
        var preparedPreview: SetlistSharingService.Preview?

        NSFileCoordinator(filePresenter: nil).coordinate(
            readingItemAt: sourceURL,
            options: .withoutChanges,
            error: &coordinationError
        ) { coordinatedURL in
            do {
                try FileManager.default.copyItem(at: coordinatedURL, to: destination)
                preparedPreview = try SetlistSharingService.preview(from: destination)
            } catch {
                copyError = error
                try? FileManager.default.removeItem(at: destination)
            }
        }

        if let coordinationError {
            scoreLibrary.showNotice("Could Not Open Setlist Bundle", message: coordinationError.localizedDescription)
            return
        }
        if let copyError {
            scoreLibrary.showNotice("Invalid Setlist Bundle", message: copyError.localizedDescription)
            return
        }
        guard let preparedPreview else {
            scoreLibrary.showNotice("Invalid Setlist Bundle", message: "The selected file could not be read as a MeloScore Setlist bundle.")
            return
        }

        pendingImportURL = destination
        pendingImportPreview = preparedPreview
        showingImportConfirmation = true
    }

    private func importPendingSetlistBundle() {
        guard let url = pendingImportURL else { return }
        do {
            let result = try setlistLibrary.importSetlistBundle(from: url)
            // The imported score files are stored under Documents/MeloScore/Shared Setlists.
            // Refresh the independent File Browser store so its sidebar folder tree
            // immediately reflects the new directory (SetlistLibraryStore.refresh()
            // only refreshes the Setlist Library's own tree). Reveal the imported
            // Setlist folder even when its parent was previously collapsed.
            scoreLibrary.refresh(scrollToFolder: result.scoresFolderURL)
            scoreLibrary.showNotice(
                "Setlist Imported",
                message: "\(result.preview.setlistName) was imported with \(result.preview.trackCount) score(s). It is saved as a separate local Setlist."
            )
            discardPendingImport()
        } catch is ScoreLibraryQuotaError {
            // The shared Setlist bundle would add more physical score files
            // than the current MeloScore Lite allowance.
            scoreLibrary.showReachedScoresLimit()
            discardPendingImport()
        } catch {
            scoreLibrary.showNotice("Could Not Import Setlist", message: error.localizedDescription)
            discardPendingImport()
        }
    }

    private func discardPendingImport() {
        if let pendingImportURL { try? FileManager.default.removeItem(at: pendingImportURL) }
        pendingImportURL = nil
        pendingImportPreview = nil
    }

    private func iconButton(_ systemName: String, title: String, tint: Color = .accentColor, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: 20, weight: .semibold))
                .foregroundStyle(tint)
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .help(title)
    }
}

private struct SetlistBrowserListRow: View {
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore

    let entry: SetlistBrowserEntry
    let isMultiSelecting: Bool
    let isSelected: Bool
    @Binding var isTrashRevealed: Bool
    let onActivate: () -> Void
    let isSharedCollection: Bool
    let onEditSetlist: () -> Void
    let onPersonalCopy: () -> Void
    let onRenameFolder: () -> Void
    let onShareSetlist: (Bool) -> Void

    @State private var suppressNextActivation = false
    @State private var swipeDragTranslation: CGFloat = 0

    private let trashRevealWidth: CGFloat = 96
    private var isSetlistDocument: Bool { setlistLibrary.isSetlistDocument(entry.url) }
    private var setlistActionTitle: String {
        setlistLibrary.canEditSetlist(at: entry.url) ? "Edit" : "Create Personal Copy"
    }
    private var canSwipeToTrash: Bool { !isMultiSelecting && !setlistLibrary.isShowingTrash }
    private var restingSwipeOffset: CGFloat { isTrashRevealed ? -trashRevealWidth : 0 }
    private var displayedSwipeOffset: CGFloat {
        guard canSwipeToTrash else { return 0 }
        return min(0, max(-trashRevealWidth, restingSwipeOffset + swipeDragTranslation))
    }
    private var trashRevealProgress: CGFloat { min(1, max(0, abs(displayedSwipeOffset) / trashRevealWidth)) }

    var body: some View {
        ZStack(alignment: .trailing) {
            if canSwipeToTrash {
                Button {
                    withAnimation(.easeOut(duration: 0.18)) { isTrashRevealed = false }
                    setlistLibrary.requestMoveToTrash([entry.url])
                } label: {
                    Image(systemName: "trash.fill")
                        .font(.system(size: 21, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(width: 88)
                        .frame(maxHeight: .infinity)
                        .background(Color.red)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        // Reveal the complete button (red background and icon) from 0% to 100%.
                        .scaleEffect(trashRevealProgress, anchor: .center)
                        .opacity(trashRevealProgress)
                }
                .buttonStyle(.plain)
                .allowsHitTesting(trashRevealProgress > 0.02)
                .accessibilityLabel("Move \(setlistLibrary.displayName(for: entry)) to Setlist Trash")
                .zIndex(0)
            }

            rowForeground
                .frame(maxWidth: .infinity, alignment: .leading)
                .offset(x: displayedSwipeOffset)
                .zIndex(1)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 2)
        .frame(maxWidth: .infinity)
        .background(Color(uiColor: .systemGroupedBackground))
        .contentShape(Rectangle())
        .simultaneousGesture(
            DragGesture(minimumDistance: 18, coordinateSpace: .local)
                .onChanged { value in
                    let dx = value.translation.width
                    let dy = value.translation.height
                    if canSwipeToTrash && abs(dx) > 12 && abs(dx) > abs(dy) * 1.20 {
                        suppressNextActivation = true
                        swipeDragTranslation = min(0, max(-trashRevealWidth, restingSwipeOffset + dx)) - restingSwipeOffset
                    }
                }
                .onEnded { value in
                    let dx = value.translation.width
                    let dy = value.translation.height
                    if canSwipeToTrash && abs(dx) > abs(dy) * 1.20 {
                        let finalOffset = min(0, max(-trashRevealWidth, restingSwipeOffset + dx))
                        withAnimation(.easeOut(duration: 0.18)) {
                            isTrashRevealed = finalOffset <= -(trashRevealWidth * 0.45)
                            swipeDragTranslation = 0
                        }
                    } else {
                        swipeDragTranslation = 0
                    }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                        suppressNextActivation = false
                    }
                }
        )
        .onDrag { setlistLibrary.dragProvider(for: entry.url) }
        .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
            guard entry.isDirectory, !setlistLibrary.isShowingTrash else { return false }
            return setlistLibrary.acceptDrop(providers, into: entry.url)
        }
    }

    private var rowForeground: some View {
        HStack(alignment: .top, spacing: 12) {
            if isMultiSelecting {
                Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                    .font(.system(size: 20))
                    .foregroundStyle(isSelected ? Color.accentColor : Color.secondary)
                    .frame(width: 24)
            }

            Image(systemName: entry.isDirectory ? "folder.fill" : (isSetlistDocument ? "music.note.list" : "music.note"))
                .font(.system(size: 21))
                .foregroundStyle(entry.isDirectory ? Color.accentColor : Color.secondary)
                .frame(width: 28, alignment: .top)
                .padding(.top, 2)

            Button {
                if suppressNextActivation {
                    suppressNextActivation = false
                    return
                }
                if isTrashRevealed {
                    withAnimation(.easeOut(duration: 0.18)) { isTrashRevealed = false }
                    return
                }
                onActivate()
            } label: {
                VStack(alignment: .leading, spacing: 4) {
                    Text(setlistLibrary.displayName(for: entry))
                        .font(.body.weight(.medium))
                        .foregroundStyle(.primary)
                        .lineLimit(1)
                        .truncationMode(.middle)
                    if !isSetlistDocument {
                        Text(entry.isDirectory ? "Folder" : (setlistLibrary.sourceURL(for: entry)?.pathExtension.uppercased() ?? "Score Link"))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }

                    if isSetlistDocument {
                        let tracks = setlistLibrary.trackSummaries(for: entry.url)
                        if !tracks.isEmpty {
                            VStack(alignment: .leading, spacing: 3) {
                                ForEach(tracks) { track in
                                    VStack(alignment: .leading, spacing: 1) {
                                        HStack(spacing: 6) {
                                            Text("\(track.index).")
                                                .monospacedDigit()
                                                .foregroundStyle(.secondary)
                                            Text(track.displayName)
                                                .foregroundStyle(track.isAvailable ? Color.primary : Color.secondary)
                                                .lineLimit(1)
                                                .truncationMode(.middle)
                                            Spacer(minLength: 8)
                                            if !track.isAvailable {
                                                Text("MISSING")
                                                    .font(.system(size: 9, weight: .bold))
                                                    .foregroundStyle(.red)
                                            }
                                            Text(track.fileType)
                                                .font(.system(size: 10, weight: .bold))
                                                .foregroundStyle(.secondary)
                                                .padding(.horizontal, 7)
                                                .padding(.vertical, 3)
                                                .background(Color.secondary.opacity(0.12), in: Capsule())
                                        }
                                        if track.fileType == "MSCZ" {
                                            HStack(spacing: 10) {
                                                Text("Original Key: \(track.originalKey ?? "—")")
                                                Text("Saved Key: \(track.savedKey ?? "—")")
                                                Text("BPM: \(track.bpm.map(String.init) ?? "—")")
                                            }
                                            .font(.system(size: 13, weight: .medium))
                                            .foregroundStyle(.secondary)
                                            .padding(.leading, 18)
                                        }
                                    }
                                }
                            }
                            .padding(.top, 3)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if !isMultiSelecting {
                Menu {
                    if setlistLibrary.isShowingTrash {
                        Button {
                            setlistLibrary.recoverFromTrash(entry.url)
                        } label: {
                            Label("Restore", systemImage: "arrow.uturn.backward")
                        }
                        Button(role: .destructive) {
                            setlistLibrary.permanentlyDelete(entry.url)
                        } label: {
                            Label("Delete Permanently", systemImage: "trash")
                        }
                    } else if isSharedCollection {
                        if isSetlistDocument {
                            Button(action: onPersonalCopy) {
                                Label("Create Personal Copy", systemImage: "doc.on.doc")
                            }
                        } else if entry.isDirectory {
                            Button(action: onRenameFolder) {
                                Label("Rename", systemImage: "pencil")
                            }
                        }
                        Button(role: .destructive) {
                            setlistLibrary.requestMoveToTrash([entry.url])
                        } label: {
                            Label("Move to Trash", systemImage: "trash")
                        }
                    } else {
                        if isSetlistDocument {
                            Button(action: onEditSetlist) {
                                Label(setlistActionTitle, systemImage: setlistActionTitle == "Edit" ? "pencil" : "doc.on.doc")
                            }
                            Menu {
                                Button {
                                    onShareSetlist(false)
                                } label: {
                                    Label("Scores and Keys Only", systemImage: "music.note.list")
                                }
                                Button {
                                    onShareSetlist(true)
                                } label: {
                                    Label("Include Handwriting", systemImage: "pencil.tip.crop.circle")
                                }
                            } label: {
                                Label("Share Setlist", systemImage: "square.and.arrow.up")
                            }
                        }
                        Button(role: .destructive) {
                            setlistLibrary.requestMoveToTrash([entry.url])
                        } label: {
                            Label("Move to Trash", systemImage: "trash")
                        }
                    }
                } label: {
                    Image(systemName: "ellipsis")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .frame(width: 32, height: 36)
                        .contentShape(Rectangle())
                }
                .accessibilityLabel("Actions for \(setlistLibrary.displayName(for: entry))")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 13)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(isSelected && isMultiSelecting ? Color.accentColor.opacity(0.10) : Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 10))
        .contentShape(RoundedRectangle(cornerRadius: 10))
    }
}

private struct BorderlessModalHeader: View {
    let title: String
    let leftSystemImage: String
    let rightSystemImage: String
    let leftAccessibilityLabel: String
    let rightAccessibilityLabel: String
    let rightDisabled: Bool
    var backgroundColor: Color = Color(uiColor: .systemGroupedBackground)
    let leftAction: () -> Void
    let rightAction: () -> Void

    var body: some View {
        HStack {
            Button(action: leftAction) {
                Image(systemName: leftSystemImage)
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(.primary)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .background(Color.clear)
            .accessibilityLabel(leftAccessibilityLabel)

            Spacer(minLength: 44)

            Button(action: rightAction) {
                Image(systemName: rightSystemImage)
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(Color.accentColor)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .background(Color.clear)
            .disabled(rightDisabled)
            .opacity(rightDisabled ? 0.4 : 1)
            .accessibilityLabel(rightAccessibilityLabel)
        }
        .overlay {
            Text(title)
                .font(.headline)
                .lineLimit(1)
                .allowsHitTesting(false)
        }
        .padding(.horizontal, 12)
        .frame(height: 52)
        .background(backgroundColor)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(Color(uiColor: .separator).opacity(0.45))
                .frame(height: 0.5)
        }
    }
}

private struct SetlistEditorSheet: View {
    @EnvironmentObject private var scoreLibrary: ScoreLibraryStore
    @Environment(\.dismiss) private var dismiss

    let setlistURL: URL?
    let onSave: (String, [SetlistTrackInput], URL?) -> Bool

    @State private var setlistName: String
    @State private var tracks: [SetlistTrackInput]
    @State private var isEditingScores = false
    @State private var showingScorePicker = false
    @State private var showingValidationAlert = false

    @MainActor
    init(setlistURL: URL?, store: SetlistLibraryStore, onSave: @escaping (String, [SetlistTrackInput], URL?) -> Bool) {
        self.setlistURL = setlistURL
        self.onSave = onSave
        let existing = setlistURL.flatMap { store.setlistDocument(at: $0) }
        _setlistName = State(initialValue: existing?.name ?? "")
        _tracks = State(initialValue: setlistURL.map { store.editorTracks(for: $0) } ?? [])
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                BorderlessModalHeader(
                    title: setlistURL == nil ? "New Setlist" : "Edit Setlist",
                    leftSystemImage: "xmark",
                    rightSystemImage: "square.and.arrow.down",
                    leftAccessibilityLabel: "Cancel",
                    rightAccessibilityLabel: "Save Setlist",
                    rightDisabled: setlistName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                    leftAction: { dismiss() },
                    rightAction: {
                        guard onSave(setlistName, tracks, setlistURL) else {
                            showingValidationAlert = true
                            return
                        }
                        dismiss()
                    }
                )

                List {
                    Section {
                        TextField("Name", text: $setlistName)
                            .textInputAutocapitalization(.words)
                            .autocorrectionDisabled()
                    } header: {
                        Text("Setlist Name")
                    }

                    Section {
                        if tracks.isEmpty {
                            Text("No music scores selected")
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        } else {
                            ForEach(tracks) { track in
                                let url = track.url
                                HStack(spacing: 12) {
                                    if isEditingScores {
                                        Button(role: .destructive) {
                                            tracks.removeAll { $0.trackID == track.trackID }
                                            if tracks.isEmpty { isEditingScores = false }
                                        } label: {
                                            Image(systemName: "trash.fill")
                                                .font(.system(size: 18, weight: .semibold))
                                                .foregroundStyle(.red)
                                                .frame(width: 36, height: 36)
                                        }
                                        .buttonStyle(.plain)
                                        .accessibilityLabel("Remove this appearance of \(ScoreDisplayName.forURL(url))")
                                    }
                                    Image(systemName: scoreIcon(for: url))
                                        .foregroundStyle(.secondary)
                                        .frame(width: 24)
                                    VStack(alignment: .leading, spacing: 3) {
                                        Text(ScoreDisplayName.forURL(url))
                                            .foregroundStyle(.primary)
                                            .lineLimit(1)
                                            .truncationMode(.middle)
                                        HStack(spacing: 8) {
                                            Text(url.pathExtension.uppercased())
                                                .font(.caption2.weight(.semibold))
                                                .foregroundStyle(.tertiary)
                                            Text("Track \(tracks.firstIndex(where: { $0.trackID == track.trackID }).map { $0 + 1 } ?? 0)")
                                                .font(.caption2)
                                                .foregroundStyle(.tertiary)
                                            if !FileManager.default.fileExists(atPath: url.path) {
                                                Text("Missing source — reference retained")
                                                    .font(.caption2)
                                                    .foregroundStyle(.red)
                                            }
                                        }
                                    }
                                }
                                .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                                    Button(role: .destructive) {
                                        tracks.removeAll { $0.trackID == track.trackID }
                                        if tracks.isEmpty { isEditingScores = false }
                                    } label: {
                                        Image(systemName: "trash.fill")
                                    }
                                    .tint(.red)
                                    .accessibilityLabel("Remove this appearance of \(ScoreDisplayName.forURL(url))")
                                }
                            }
                            .onMove { source, destination in
                                tracks.move(fromOffsets: source, toOffset: destination)
                            }
                        }
                    } header: {
                        HStack(spacing: 14) {
                            Text("Music Score")
                            Spacer()
                            Button {
                                showingScorePicker = true
                            } label: {
                                Image(systemName: "plus")
                                    .font(.system(size: 18, weight: .semibold))
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Add Music Scores")

                            if !tracks.isEmpty {
                                Button {
                                    isEditingScores.toggle()
                                } label: {
                                    Image(systemName: isEditingScores ? "checkmark" : "pencil")
                                        .font(.system(size: 17, weight: .semibold))
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel(isEditingScores ? "Done Editing Scores" : "Edit Scores")
                            }
                        }
                    }
                }
                .listStyle(.insetGrouped)
                .environment(\.editMode, Binding(
                    get: { isEditingScores ? .active : .inactive },
                    set: { isEditingScores = ($0 == .active) }
                ))
            }
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showingScorePicker) {
                ScoreLibraryPickerSheet(rootURL: scoreLibrary.rootURL) { selectedURLs in
                    // Each tap on Add creates a new Setlist track, even when its
                    // source Score already appears elsewhere in this Setlist.
                    tracks.append(contentsOf: selectedURLs.map { SetlistTrackInput(url: $0) })
                    if tracks.isEmpty { isEditingScores = false }
                }
                .environmentObject(scoreLibrary)
                .presentationDetents([.large])
                .presentationDragIndicator(.hidden)
            }
            .alert("Could Not Save Setlist", isPresented: $showingValidationAlert) {
                Button("OK", role: .cancel) { }
            } message: {
                Text("Enter a valid setlist name and make sure the Setlist Library is writable.")
            }
        }
    }

    private func scoreIcon(for url: URL) -> String {
        switch url.pathExtension.lowercased() {
        case "pdf": return "doc.richtext"
        case "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff": return "photo"
        default: return "music.note"
        }
    }
}

private struct ScoreLibraryPickerSheet: View {
    @EnvironmentObject private var scoreLibrary: ScoreLibraryStore
    @Environment(\.dismiss) private var dismiss

    let rootURL: URL
    let onSave: ([URL]) -> Void

    @State private var folderStack: [URL]
    @State private var additions: [URL] = []

    init(rootURL: URL, onSave: @escaping ([URL]) -> Void) {
        self.rootURL = rootURL
        self.onSave = onSave
        _folderStack = State(initialValue: [rootURL])
    }

    private var currentFolder: URL { folderStack.last ?? rootURL }

    private var items: [URL] {
        let urls = (try? FileManager.default.contentsOfDirectory(
            at: currentFolder,
            includingPropertiesForKeys: [.isDirectoryKey, .isHiddenKey],
            options: [.skipsHiddenFiles]
        )) ?? []
        return urls.filter { url in
            guard let values = try? url.resourceValues(forKeys: [.isDirectoryKey, .isHiddenKey]), values.isHidden != true else { return false }
            return values.isDirectory == true || scoreLibrary.isSupportedLibraryFile(url)
        }.sorted { lhs, rhs in
            let leftDirectory = (try? lhs.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true
            let rightDirectory = (try? rhs.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true
            if leftDirectory != rightDirectory { return leftDirectory && !rightDirectory }
            return lhs.lastPathComponent.localizedStandardCompare(rhs.lastPathComponent) == .orderedAscending
        }
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                BorderlessModalHeader(
                    title: "Score Library",
                    leftSystemImage: "xmark",
                    rightSystemImage: "checkmark",
                    leftAccessibilityLabel: "Cancel",
                    rightAccessibilityLabel: "Done Adding Scores",
                    rightDisabled: additions.isEmpty,
                    backgroundColor: .white,
                    leftAction: { dismiss() },
                    rightAction: {
                        onSave(additions)
                        dismiss()
                    }
                )
                if folderStack.count > 1 {
                    HStack {
                        Button {
                            if folderStack.count > 1 { folderStack.removeLast() }
                        } label: {
                            Image(systemName: "chevron.left")
                                .font(.system(size: 18, weight: .semibold))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Back")
                        Spacer()
                        Text(folderBreadcrumb)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                }
                List {
                    ForEach(items, id: \.standardizedFileURL.path) { url in
                        let isDirectory = (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true
                        if isDirectory {
                            Button {
                                folderStack.append(url)
                            } label: {
                                HStack(spacing: 12) {
                                    Image(systemName: "folder.fill").foregroundStyle(Color.accentColor).frame(width: 22)
                                    Text(url.lastPathComponent).foregroundStyle(.primary)
                                    Spacer(minLength: 12)
                                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
                                }
                                .frame(maxWidth: .infinity, minHeight: 54, alignment: .leading)
                                .padding(.horizontal, 16)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0))
                            .listRowBackground(Color.white)
                        } else {
                            HStack(spacing: 12) {
                                Image(systemName: "music.note.list").foregroundStyle(.secondary).frame(width: 22)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(ScoreDisplayName.forURL(url)).foregroundStyle(.primary).lineLimit(1)
                                    Text(url.pathExtension.uppercased()).font(.caption2.weight(.semibold)).foregroundStyle(.tertiary)
                                }
                                Spacer()
                                Button {
                                    additions.append(url.standardizedFileURL)
                                } label: {
                                    Image(systemName: "plus.circle.fill")
                                        .font(.system(size: 24))
                                        .foregroundStyle(Color.accentColor)
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("Add another occurrence of \(ScoreDisplayName.forURL(url))")
                            }
                            .frame(maxWidth: .infinity, minHeight: 54)
                            .padding(.horizontal, 16)
                            .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0))
                            .listRowBackground(Color.white)
                        }
                    }
                }
                .listStyle(.plain)
                if !additions.isEmpty {
                    HStack {
                        Text("\(additions.count) track(s) to add")
                            .font(.subheadline.weight(.medium))
                        Spacer()
                        Button("Undo Last") { _ = additions.popLast() }
                            .font(.subheadline)
                    }
                    .padding(.horizontal, 18)
                    .padding(.vertical, 10)
                    .background(Color(uiColor: .secondarySystemBackground))
                }
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private var folderBreadcrumb: String {
        let root = rootURL.standardizedFileURL.path
        let current = currentFolder.standardizedFileURL.path
        if current == root { return "MeloScore" }
        return current.replacingOccurrences(of: root + "/", with: "MeloScore  ›  ").replacingOccurrences(of: "/", with: "  ›  ")
    }
}


/// Presents the Setlist bundle picker from a UIKit anchor. The main browser
/// already has a score importer on its parent view; using a UIKit presenter
/// here avoids competing nested SwiftUI fileImporter presentations.
private struct SetlistBundleDocumentPicker: UIViewControllerRepresentable {
    @Binding var isPresented: Bool
    let onPick: ([URL]) -> Void
    let onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }

    func makeUIViewController(context: Context) -> SetlistBundlePickerAnchorViewController {
        let controller = SetlistBundlePickerAnchorViewController()
        controller.onDidAppear = { [weak coordinator = context.coordinator, weak controller] in
            guard let controller else { return }
            coordinator?.presentPickerIfNeeded(from: controller)
        }
        return controller
    }

    func updateUIViewController(_ controller: SetlistBundlePickerAnchorViewController, context: Context) {
        context.coordinator.parent = self
        controller.onDidAppear = { [weak coordinator = context.coordinator, weak controller] in
            guard let controller else { return }
            coordinator?.presentPickerIfNeeded(from: controller)
        }
        if isPresented {
            context.coordinator.presentPickerIfNeeded(from: controller)
        } else {
            context.coordinator.dismissPickerIfNeeded()
        }
    }

    static func dismantleUIViewController(_ controller: SetlistBundlePickerAnchorViewController, coordinator: Coordinator) {
        coordinator.dismissPickerIfNeeded()
        controller.onDidAppear = nil
    }

    @MainActor
    final class Coordinator: NSObject, UIDocumentPickerDelegate {
        var parent: SetlistBundleDocumentPicker
        private weak var anchor: SetlistBundlePickerAnchorViewController?
        private var activePicker: UIDocumentPickerViewController?
        private var isPresenting = false
        private var retryCount = 0

        init(parent: SetlistBundleDocumentPicker) {
            self.parent = parent
        }

        func presentPickerIfNeeded(from anchor: SetlistBundlePickerAnchorViewController) {
            self.anchor = anchor
            guard parent.isPresented,
                  anchor.viewIfLoaded?.window != nil,
                  activePicker == nil,
                  !isPresenting else { return }

            let presenter = topMostPresenter(from: anchor)
            guard presenter.presentedViewController == nil else {
                guard retryCount < 10 else {
                    retryCount = 0
                    parent.onCancel()
                    return
                }
                retryCount += 1
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self, weak anchor] in
                    guard let self, let anchor else { return }
                    self.presentPickerIfNeeded(from: anchor)
                }
                return
            }

            retryCount = 0
            let picker = UIDocumentPickerViewController(
                forOpeningContentTypes: [.meloScoreSetlistBundle, .zip],
                asCopy: true
            )
            picker.delegate = self
            picker.allowsMultipleSelection = false
            picker.shouldShowFileExtensions = true
            picker.modalPresentationStyle = .formSheet

            activePicker = picker
            isPresenting = true
            presenter.present(picker, animated: true) { [weak self] in
                self?.isPresenting = false
            }
        }

        func dismissPickerIfNeeded() {
            guard let picker = activePicker else { return }
            activePicker = nil
            if picker.presentingViewController != nil {
                picker.dismiss(animated: true)
            }
        }

        func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            let picker = activePicker
            activePicker = nil
            guard !urls.isEmpty else {
                parent.onCancel()
                return
            }
            if picker?.presentingViewController != nil {
                picker?.dismiss(animated: true) { [weak self] in
                    self?.parent.isPresented = false
                    self?.parent.onPick(urls)
                }
            } else {
                parent.isPresented = false
                parent.onPick(urls)
            }
        }

        func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
            let picker = activePicker
            activePicker = nil
            if picker?.presentingViewController != nil {
                picker?.dismiss(animated: true) { [weak self] in
                    self?.parent.isPresented = false
                    self?.parent.onCancel()
                }
            } else {
                parent.isPresented = false
                parent.onCancel()
            }
        }

        private func topMostPresenter(from anchor: UIViewController) -> UIViewController {
            var presenter: UIViewController = anchor
            while let presented = presenter.presentedViewController {
                presenter = presented
            }
            return presenter
        }
    }
}

@MainActor
private final class SetlistBundlePickerAnchorViewController: UIViewController {
    var onDidAppear: (() -> Void)?

    override func loadView() {
        let view = UIView()
        view.backgroundColor = .clear
        self.view = view
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        onDidAppear?()
    }
}


private struct ShareableSetlistFile: Identifiable {
    let id = UUID()
    let url: URL
}

private struct SetlistShareActivityView: UIViewControllerRepresentable {
    let activityItems: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: activityItems, applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) { }
}


/// Selects a My Setlists folder before making an independent Personal Copy.
private struct SetlistPersonalCopyDestinationSheet: View {
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    @EnvironmentObject private var scoreLibrary: ScoreLibraryStore
    @Environment(\.dismiss) private var dismiss

    let sourceURL: URL
    @State private var selectedDestination: URL
    @State private var newFolderName = ""
    @State private var showingCreateFolder = false

    init(sourceURL: URL, rootURL: URL) {
        self.sourceURL = sourceURL
        _selectedDestination = State(initialValue: rootURL)
    }

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                Text("Select destination")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .allowsHitTesting(false)

                HStack(spacing: 2) {
                    Button { dismiss() } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 18, weight: .semibold))
                            .frame(width: 44, height: 44)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Cancel")

                    Spacer(minLength: 0)

                    Button {
                        newFolderName = ""
                        showingCreateFolder = true
                    } label: {
                        Image(systemName: "folder.badge.plus")
                            .font(.system(size: 19, weight: .semibold))
                            .frame(width: 44, height: 44)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Create Folder")

                    Button {
                        if let copy = setlistLibrary.createPersonalCopy(from: sourceURL, into: selectedDestination) {
                            scoreLibrary.showNotice("Personal Copy Created", message: copy.deletingPathExtension().lastPathComponent)
                        } else {
                            scoreLibrary.showNotice("Could Not Create Copy", message: "The shared Setlist could not be copied to the selected destination.")
                        }
                        dismiss()
                    } label: {
                        Image(systemName: "checkmark")
                            .font(.system(size: 19, weight: .semibold))
                            .foregroundStyle(Color.accentColor)
                            .frame(width: 44, height: 44)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Confirm Personal Copy")
                }
            }
            .padding(.horizontal, 12)
            .frame(height: 54)

            ScrollView {
                LazyVStack(alignment: .leading, spacing: 3) {
                    Button { selectedDestination = setlistLibrary.rootURL } label: {
                        HStack(spacing: 9) {
                            Image(systemName: "house.fill").foregroundStyle(.secondary)
                            Text("My Setlists").font(.subheadline.weight(.medium))
                            Spacer()
                            if selectedDestination.standardizedFileURL == setlistLibrary.rootURL.standardizedFileURL {
                                Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.accentColor)
                            }
                        }
                        .padding(.vertical, 10)
                        .padding(.horizontal, 10)
                        .background(selectedDestination.standardizedFileURL == setlistLibrary.rootURL.standardizedFileURL ? Color.accentColor.opacity(0.12) : Color.clear, in: RoundedRectangle(cornerRadius: 8))
                    }
                    .buttonStyle(.plain)
                    ForEach(setlistLibrary.folderTree) { node in
                        SetlistDestinationFolderRow(node: node, selectedDestination: $selectedDestination)
                    }
                }
                .padding(14)
            }
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .alert("Create Folder", isPresented: $showingCreateFolder) {
            TextField("Folder Name", text: $newFolderName)
                .textInputAutocapitalization(.words)
                .autocorrectionDisabled()
            Button("Cancel", role: .cancel) { newFolderName = "" }
            Button("Create") {
                if let created = setlistLibrary.createFolder(named: newFolderName, in: selectedDestination) {
                    selectedDestination = created
                } else {
                    scoreLibrary.showNotice("Could Not Create Folder", message: "Enter a valid name and make sure it does not already exist.")
                }
                newFolderName = ""
            }
        }
    }
}

private struct SetlistDestinationFolderRow: View {
    let node: SetlistFolderNode
    @Binding var selectedDestination: URL
    @State private var isExpanded = true

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 8) {
                if !node.children.isEmpty {
                    Button { isExpanded.toggle() } label: {
                        Image(systemName: isExpanded ? "chevron.down" : "chevron.right")
                            .font(.caption.weight(.semibold))
                            .frame(width: 18, height: 30)
                    }
                    .buttonStyle(.plain)
                } else {
                    Color.clear.frame(width: 18, height: 30)
                }
                Button { selectedDestination = node.url } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "folder.fill").foregroundStyle(.secondary)
                        Text(node.name).font(.subheadline)
                        Spacer()
                        if selectedDestination.standardizedFileURL == node.url.standardizedFileURL {
                            Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.accentColor)
                        }
                    }
                    .padding(.vertical, 7)
                    .padding(.horizontal, 8)
                    .background(selectedDestination.standardizedFileURL == node.url.standardizedFileURL ? Color.accentColor.opacity(0.12) : Color.clear, in: RoundedRectangle(cornerRadius: 8))
                }
                .buttonStyle(.plain)
            }
            .padding(.leading, 10)
            if isExpanded {
                ForEach(node.children) { child in
                    SetlistDestinationFolderRow(node: child, selectedDestination: $selectedDestination)
                        .padding(.leading, 18)
                }
            }
        }
    }
}
