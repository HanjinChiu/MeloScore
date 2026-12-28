import SwiftUI
import UIKit
import UniformTypeIdentifiers
import PDFKit
import ImageIO

struct FileBrowserView: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    @Binding var layout: BrowserLayout
    @Binding var showingImporter: Bool
    @Binding var showingFolderPicker: Bool
    @Binding var showingSettings: Bool

    @State private var isMultiSelecting = false
    @State private var selectedItemIDs: Set<String> = []
    @State private var revealedSwipeItemID: String?
    @State private var showingSharedCopyDestination = false
    @State private var sharedCopySourceURLs: [URL] = []

    private var selectedURLs: [URL] {
        library.entries
            .filter { selectedItemIDs.contains($0.id) }
            .map(\.url)
    }

    var body: some View {
        VStack(spacing: 0) {
            header
            Divider()
            if let progress = library.importProgress {
                importProgressBanner(progress)
                    .padding(.horizontal, 12)
                    .padding(.top, 10)
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
            if library.entries.isEmpty {
                emptyState
            } else {
                switch layout {
                case .list: listContent
                case .thumbnails: thumbnailContent
                }
            }
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .sheet(isPresented: $showingSharedCopyDestination) {
            ScoreCopyDestinationSheet(sourceURLs: sharedCopySourceURLs)
                .environmentObject(library)
                .presentationDetents([.large])
                .presentationDragIndicator(.hidden)
        }
        .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
            guard !library.isShowingTrash, !library.isShowingSharedSetlists else { return false }
            return library.acceptDrop(providers, into: library.selectedFolderURL)
        }
        .onChange(of: library.selectedFolderURL) { _, _ in
            clearSelection()
        }
        .onChange(of: library.entries.map(\.id)) { _, ids in
            let currentIDs = Set(ids)
            selectedItemIDs.formIntersection(currentIDs)
            if let revealedSwipeItemID, !currentIDs.contains(revealedSwipeItemID) {
                self.revealedSwipeItemID = nil
            }
        }
    }

    private var header: some View {
        HStack(spacing: 12) {
            if canNavigateToParentFolder {
                iconToolbarButton("chevron.left", title: "Go to Parent Folder") {
                    library.selectFolder(library.selectedFolderURL.deletingLastPathComponent())
                }
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(headerTitle)
                    .font(.title2.weight(.semibold))
                    .lineLimit(1)
                Text(isSharedScoresRoot ? "Scores Imported from Shared Setlists" : breadcrumbText)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            Spacer(minLength: 12)

            if library.isShowingTrash {
                iconToolbarButton("trash.slash", title: "Empty Trash", tint: .red) {
                    library.requestEmptyTrashConfirmation()
                }
                .disabled(library.trashItemCount == 0)

                iconToolbarButton("arrow.uturn.backward", title: "Recover", tint: .accentColor) {
                    handleRecoverButton()
                }
                .disabled(library.trashItemCount == 0)

            } else if library.isShowingSharedSetlists {
                if isMultiSelecting {
                    Button("Cancel") { clearSelection() }
                        .buttonStyle(.bordered)
                    Button(action: handleTrashButton) {
                        Image(systemName: "trash.fill")
                            .font(.system(size: 20, weight: .semibold))
                            .foregroundStyle(.red)
                            .frame(width: 48, height: 48)
                    }
                    .buttonStyle(.plain)
                    .disabled(selectedItemIDs.isEmpty)
                    .accessibilityLabel("Move Selected Items to Trash")
                } else {
                    folderBrowserLayoutControls
                    iconToolbarButton("trash.fill", title: "Select Items to Move to Trash", tint: .red) {
                        handleTrashButton()
                    }
                }
            } else if isMultiSelecting {
                Button("Cancel") { clearSelection() }
                    .buttonStyle(.bordered)

                Button(action: handleTrashButton) {
                    Label(selectedItemIDs.isEmpty ? "Select Items" : "Move to Trash (\(selectedItemIDs.count))",
                          systemImage: "trash.fill")
                        .labelStyle(.iconOnly)
                }
                .buttonStyle(.bordered)
                .tint(.red)
                .accessibilityLabel("Move Selected Items to Trash")
            } else {
                folderBrowserLayoutControls

                iconToolbarButton("folder.badge.plus", title: "New Folder") {
                    library.requestNewFolderPrompt()
                }

                importMenuButton

                iconToolbarButton("trash.fill", title: "Select Items to Move to Trash", tint: .red) {
                    handleTrashButton()
                }

                iconToolbarButton("gearshape", title: "Settings") {
                    showingSettings = true
                }
            }
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 16)
    }

    private var folderBrowserLayoutControls: some View {
        HStack(spacing: 18) {
            Button {
                withAnimation(.easeInOut(duration: 0.15)) { layout = .list }
            } label: {
                Image(systemName: "list.bullet")
                    .font(.system(size: 21, weight: layout == .list ? .semibold : .regular))
                    .foregroundStyle(Color.accentColor.opacity(layout == .list ? 1.0 : 0.65))
                    .frame(width: 34, height: 40)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("List View")
            .accessibilityValue(layout == .list ? "Selected" : "Not selected")

            Button {
                withAnimation(.easeInOut(duration: 0.15)) { layout = .thumbnails }
            } label: {
                Image(systemName: "square.grid.2x2")
                    .font(.system(size: 21, weight: layout == .thumbnails ? .semibold : .regular))
                    .foregroundStyle(Color.accentColor.opacity(layout == .thumbnails ? 1.0 : 0.65))
                    .frame(width: 34, height: 40)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Thumbnail View")
            .accessibilityValue(layout == .thumbnails ? "Selected" : "Not selected")
        }
    }

    private var importMenuButton: some View {
        Menu {
            Button {
                showingImporter = true
            } label: {
                Label("Import Files or ZIP", systemImage: "doc.badge.plus")
            }

            Button {
                showingFolderPicker = true
            } label: {
                Label("Import Folder", systemImage: "folder")
            }
        } label: {
            Image(systemName: "square.and.arrow.down")
                .font(.system(size: 20, weight: .semibold))
                .foregroundStyle(Color.accentColor)
                .frame(width: 48, height: 48)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .frame(width: 48, height: 48)
        .help("Import Files or Folder")
        .accessibilityLabel("Import")
    }

    @ViewBuilder
    private func importProgressBanner(_ progress: LibraryImportProgress) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 10) {
                Text(progress.message)
                    .font(.subheadline.weight(.medium))
                    .lineLimit(1)
                    .truncationMode(.middle)
                Spacer(minLength: 8)
                if let fraction = progress.fraction {
                    Text("\(Int((fraction * 100).rounded()))%")
                        .font(.caption.monospacedDigit().weight(.semibold))
                        .foregroundStyle(.secondary)
                }
            }
            if let fraction = progress.fraction {
                ProgressView(value: fraction)
                    .progressViewStyle(.linear)
            } else {
                ProgressView()
                    .progressViewStyle(.linear)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 11)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
        .overlay {
            RoundedRectangle(cornerRadius: 12)
                .strokeBorder(Color.primary.opacity(0.06), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Importing. \(progress.message)")
    }

    private func iconToolbarButton(
        _ systemName: String,
        title: String,
        tint: Color = .accentColor,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: 20, weight: .semibold))
                .foregroundStyle(tint)
                .frame(width: 48, height: 48)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .frame(width: 48, height: 48)
        .help(title)
        .accessibilityLabel(title)
    }

    private var canNavigateToParentFolder: Bool {
        let root = library.isShowingTrash ? library.trashURL
            : (library.isShowingSharedSetlists ? library.sharedSetlistsURL : library.rootURL)
        return library.selectedFolderURL.standardizedFileURL != root.standardizedFileURL
    }

    private var isSharedScoresRoot: Bool {
        library.isShowingSharedSetlists && library.selectedFolderURL.standardizedFileURL == library.sharedSetlistsURL.standardizedFileURL
    }

    private var headerTitle: String {
        if library.isShowingTrash {
            return library.selectedFolderURL.standardizedFileURL == library.trashURL.standardizedFileURL
                ? "Trash" : library.selectedFolderURL.lastPathComponent
        }
        if library.isShowingSharedSetlists,
           library.selectedFolderURL.standardizedFileURL == library.sharedSetlistsURL.standardizedFileURL {
            return "Shared Scores"
        }
        if library.selectedFolderURL.standardizedFileURL == library.rootURL.standardizedFileURL {
            return "My Library"
        }
        return library.selectedFolderURL.lastPathComponent
    }

    private var breadcrumbText: String {
        if library.isShowingTrash {
            let trashRoot = library.trashURL.standardizedFileURL.path
            let current = library.selectedFolderURL.standardizedFileURL.path
            if current == trashRoot { return "Deleted Items" }
            let relative = current.replacingOccurrences(of: trashRoot + "/", with: "")
            return "Trash  ›  " + relative.replacingOccurrences(of: "/", with: "  ›  ")
        }
        if library.isShowingSharedSetlists {
            let sharedRoot = library.sharedSetlistsURL.standardizedFileURL.path
            let current = library.selectedFolderURL.standardizedFileURL.path
            if current == sharedRoot { return "Shared Scores" }
            let relative = current.replacingOccurrences(of: sharedRoot + "/", with: "")
            return "Shared Scores  ›  " + relative.replacingOccurrences(of: "/", with: "  ›  ")
        }
        let root = library.rootURL.standardizedFileURL.path
        let current = library.selectedFolderURL.standardizedFileURL.path
        if current == root { return "My Library" }
        let relative = current.replacingOccurrences(of: root + "/", with: "")
        return "My Library  ›  " + relative.replacingOccurrences(of: "/", with: "  ›  ")
    }

    private var listContent: some View {
        browserContent {
            ScrollView {
                LazyVStack(spacing: 10) {
                    ForEach(library.entries) { entry in
                        BrowserListRow(
                            entry: entry,
                            isMultiSelecting: isMultiSelecting,
                            isSelected: selectedItemIDs.contains(entry.id),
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
                            onActivate: { activate(entry) },
                            onRename: { library.requestRenamePrompt(for: entry.url) },
                            onCopyToMyScore: { beginCopyToMyScore(entry.url) },
                            onDropCompleted: {}
                        )
                    }
                }
                .padding(.horizontal, 12)
                .padding(.top, 8)
                .padding(.bottom, 20)
            }
        }
    }

    private var thumbnailContent: some View {
        browserContent {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 184, maximum: 220), spacing: 18)], alignment: .leading, spacing: 18) {
                    ForEach(library.entries) { entry in
                        BrowserThumbnailCard(
                            entry: entry,
                            isMultiSelecting: isMultiSelecting,
                            isSelected: selectedItemIDs.contains(entry.id),
                            isTrashRevealed: Binding(
                                get: { revealedSwipeItemID == entry.id },
                                set: { revealed in
                                    if revealed { revealedSwipeItemID = entry.id }
                                    else if revealedSwipeItemID == entry.id { revealedSwipeItemID = nil }
                                }
                            ),
                            onActivate: { activate(entry) },
                            onRename: { library.requestRenamePrompt(for: entry.url) },
                            onCopyToMyScore: { beginCopyToMyScore(entry.url) },
                            onDragBegan: {},
                            onDragEnded: {},
                            onDropCompleted: {}
                        )
                    }
                }
                .padding(22)
            }
        }
    }

    @ViewBuilder
    private func browserContent<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        // Trash is now a permanent drop destination in the left Folder List.
        // Do not place a temporary overlay over the first row of the browser.
        content()
    }

    private var emptyState: some View {
        VStack(spacing: 12) {
            Image(systemName: library.isShowingTrash ? "trash" : (library.isShowingSharedSetlists ? "folder.badge.person.crop" : "music.note.list"))
                .font(.system(size: 48, weight: .light))
                .foregroundStyle(.tertiary)
            Text(library.isShowingTrash ? "Trash Is Empty" : (library.isShowingSharedSetlists ? "No Shared Items Here" : "This Folder Is Empty"))
                .font(.title3.weight(.medium))
                .foregroundStyle(.secondary)
            if !library.isShowingSharedSetlists {
                Text(library.isShowingTrash
                     ? "Items you move to Trash will appear here until permanently deleted."
                     : "Import scores, PDFs or images, or create a new folder.")
                    .font(.subheadline)
                    .foregroundStyle(.tertiary)
                    .multilineTextAlignment(.center)
            }
            if !library.isShowingTrash && !library.isShowingSharedSetlists {
                Menu {
                    Button {
                        showingImporter = true
                    } label: {
                        Label("Import Files or ZIP", systemImage: "doc.badge.plus")
                    }
                    Button {
                        showingFolderPicker = true
                    } label: {
                        Label("Import Folder", systemImage: "folder")
                    }
                } label: {
                    Label("Import", systemImage: "square.and.arrow.down")
                }
                .buttonStyle(.borderedProminent)
                .padding(.top, 4)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
            guard !library.isShowingTrash, !library.isShowingSharedSetlists else { return false }
            return library.acceptDrop(providers, into: library.selectedFolderURL)
        }
    }

    private var recoverButtonTitle: String {
        isMultiSelecting && !selectedItemIDs.isEmpty
            ? "Recover (\(selectedItemIDs.count))" : "Recover"
    }

    private func beginCopyToMyScore(_ url: URL) {
        sharedCopySourceURLs = [url]
        showingSharedCopyDestination = true
    }

    private func activate(_ entry: BrowserEntry) {
        revealedSwipeItemID = nil
        if isMultiSelecting {
            toggleSelection(for: entry)
        } else if entry.isDirectory {
            library.selectFolder(entry.url)
        } else {
            library.selectedEntryURL = entry.url
        }
    }

    private func toggleSelection(for entry: BrowserEntry) {
        if selectedItemIDs.contains(entry.id) {
            selectedItemIDs.remove(entry.id)
        } else {
            selectedItemIDs.insert(entry.id)
        }
    }

    private func handleTrashButton() {
        if !isMultiSelecting {
            isMultiSelecting = true
            selectedItemIDs.removeAll()
        } else if selectedItemIDs.isEmpty {
            clearSelection()
        } else {
            let targets = selectedURLs
            clearSelection()
            library.moveItemsToTrash(targets)
        }
    }

    private func handleRecoverButton() {
        if !isMultiSelecting {
            isMultiSelecting = true
            selectedItemIDs.removeAll()
        } else if selectedItemIDs.isEmpty {
            clearSelection()
        } else {
            let targets = selectedURLs
            clearSelection()
            library.recoverItemsFromTrash(targets)
        }
    }

    private func clearSelection() {
        isMultiSelecting = false
        selectedItemIDs.removeAll()
        revealedSwipeItemID = nil
    }
}

/// Hosts a SwiftUI row inside a UIViewController with a native UIDragInteraction.
/// Unlike SwiftUI's .onDrag, UIDragInteractionDelegate exposes didEndWith, so
/// a lift that is cancelled or released without moving can always close the
/// temporary Trash target without adding a competing SwiftUI gesture.
private struct LibraryDragSourceContainer<Content: View>: UIViewControllerRepresentable {
    let url: URL
    let onDragBegan: () -> Void
    let onDragEnded: () -> Void
    let content: Content

    init(
        url: URL,
        onDragBegan: @escaping () -> Void,
        onDragEnded: @escaping () -> Void,
        @ViewBuilder content: () -> Content
    ) {
        self.url = url
        self.onDragBegan = onDragBegan
        self.onDragEnded = onDragEnded
        self.content = content()
    }

    func makeUIViewController(context: Context) -> LibraryDragHostController<Content> {
        LibraryDragHostController(
            rootView: content,
            url: url,
            onDragBegan: onDragBegan,
            onDragEnded: onDragEnded
        )
    }

    func updateUIViewController(_ controller: LibraryDragHostController<Content>, context: Context) {
        controller.update(rootView: content, url: url, onDragBegan: onDragBegan, onDragEnded: onDragEnded)
    }

    func sizeThatFits(
        _ proposal: ProposedViewSize,
        uiViewController: LibraryDragHostController<Content>,
        context: Context
    ) -> CGSize? {
        let fallbackWidth = UIScreen.main.bounds.width
        let width = proposal.width ?? fallbackWidth
        let height = proposal.height ?? CGFloat.greatestFiniteMagnitude
        let fitted = uiViewController.hostingController.sizeThatFits(in: CGSize(width: width, height: height))
        return CGSize(width: proposal.width ?? fitted.width, height: proposal.height ?? fitted.height)
    }
}

private final class LibraryDragHostController<Content: View>: UIViewController, UIDragInteractionDelegate {
    fileprivate let hostingController: UIHostingController<Content>
    private var itemURL: URL
    private var onDragBegan: () -> Void
    private var onDragEnded: () -> Void
    private var dragInteraction: UIDragInteraction?

    init(rootView: Content, url: URL, onDragBegan: @escaping () -> Void, onDragEnded: @escaping () -> Void) {
        hostingController = UIHostingController(rootView: rootView)
        itemURL = url
        self.onDragBegan = onDragBegan
        self.onDragEnded = onDragEnded
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear

        addChild(hostingController)
        hostingController.view.backgroundColor = .clear
        hostingController.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(hostingController.view)
        NSLayoutConstraint.activate([
            hostingController.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            hostingController.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            hostingController.view.topAnchor.constraint(equalTo: view.topAnchor),
            hostingController.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        hostingController.didMove(toParent: self)

        let interaction = UIDragInteraction(delegate: self)
        interaction.isEnabled = true
        view.addInteraction(interaction)
        dragInteraction = interaction
    }

    func update(rootView: Content, url: URL, onDragBegan: @escaping () -> Void, onDragEnded: @escaping () -> Void) {
        hostingController.rootView = rootView
        itemURL = url
        self.onDragBegan = onDragBegan
        self.onDragEnded = onDragEnded
    }

    func dragInteraction(_ interaction: UIDragInteraction, itemsForBeginning session: UIDragSession) -> [UIDragItem] {
        onDragBegan()
        let provider = NSItemProvider(object: itemURL as NSURL)
        let item = UIDragItem(itemProvider: provider)
        item.localObject = itemURL
        return [item]
    }

    func dragInteraction(_ interaction: UIDragInteraction, session: UIDragSession, didEndWith operation: UIDropOperation) {
        onDragEnded()
    }
}

private struct BrowserListRow: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    let entry: BrowserEntry
    let isMultiSelecting: Bool
    let isSelected: Bool
    @Binding var isTrashRevealed: Bool
    let onActivate: () -> Void
    let onRename: () -> Void
    let onCopyToMyScore: () -> Void
    let onDropCompleted: () -> Void
    @State private var suppressNextActivation = false
    @State private var swipeDragTranslation: CGFloat = 0

    private let trashRevealWidth: CGFloat = 96
    private var canSwipeToTrash: Bool {
        !isMultiSelecting && !library.isShowingTrash
    }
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
                    library.moveItemsToTrash([entry.url])
                } label: {
                    Image(systemName: "trash.fill")
                        .font(.system(size: 21, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(width: 88, height: 66)
                        .background(Color.red)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        // Reveal the complete button (red background and icon) from 0% to 100%.
                        .scaleEffect(trashRevealProgress, anchor: .center)
                        .opacity(trashRevealProgress)
                }
                .buttonStyle(.plain)
                .allowsHitTesting(trashRevealProgress > 0.02)
                .accessibilityLabel("Move \(entry.displayName) to Trash")
                .zIndex(0)
            }

            rowForeground
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(height: 66)
                .offset(x: displayedSwipeOffset)
                .zIndex(1)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 66)
        .background(Color(uiColor: .systemGroupedBackground))
        .contentShape(Rectangle())
        // A simultaneous horizontal gesture preserves vertical ScrollView scrolling.
        // Suppressing the following Button action prevents a swipe from also opening the file.
        .simultaneousGesture(
            DragGesture(minimumDistance: 18, coordinateSpace: .local)
                .onChanged { value in
                    let dx = value.translation.width
                    let dy = value.translation.height
                    if canSwipeToTrash && abs(dx) > 12 && abs(dx) > abs(dy) * 1.20 {
                        suppressNextActivation = true
                        // Move the row continuously with the finger, starting from
                        // its current resting position (open or closed).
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

                    // Keep the activation guard long enough to swallow the
                    // Button tap that SwiftUI can emit after a drag gesture.
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                        suppressNextActivation = false
                    }
                }
        )
        .onDrag {
            let provider = NSItemProvider(object: entry.url as NSURL)
            provider.suggestedName = entry.url.lastPathComponent
            return provider
        }
        .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
            defer { onDropCompleted() }
            guard entry.isDirectory else { return false }
            return library.acceptDrop(providers, into: entry.url)
        }
        .environmentObject(library)
    }

    private var rowForeground: some View {
        HStack(spacing: 12) {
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
                HStack(spacing: 14) {
                    if isMultiSelecting {
                        Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: 22))
                            .foregroundStyle(isSelected ? Color.accentColor : Color.secondary)
                            .frame(width: 26, height: 42)
                    }

                    Image(systemName: fileIconName)
                        .font(.system(size: 25, weight: .regular))
                        .foregroundStyle(fileIconColor)
                        .frame(width: 34, height: 42)
                        .accessibilityHidden(true)

                    VStack(alignment: .leading, spacing: 4) {
                        Text(entry.displayName)
                            .font(.body)
                            .lineLimit(1)
                            .truncationMode(.middle)
                        if entry.isDirectory {
                            Text("Folder")
                                .font(.caption2.weight(.medium))
                                .foregroundStyle(.secondary)
                        } else if let metadata = entry.scoreMetadata {
                            Text("Key: \(metadata.key ?? "—")     BPM: \(metadata.bpm.map { String($0) } ?? "—")")
                                .font(.caption2.weight(.medium))
                            .foregroundStyle(.secondary)
                        }
                    }
                    Spacer(minLength: 8)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if !entry.isDirectory {
                Text(entry.fileType)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 5)
                    .background(Color(uiColor: .tertiarySystemFill), in: Capsule())
            }

            if !isMultiSelecting {
                LibraryItemActionMenu(
                    url: entry.url,
                    isDirectory: entry.isDirectory,
                    onRename: onRename,
                    isSharedScore: library.isShowingSharedSetlists,
                    onCopyToMyScore: onCopyToMyScore
                )
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        // Keep a fully opaque base under the selection tint. If this were a
        // translucent accent fill, the red Trash action behind the sliding row
        // could show through while a file is being opened or highlighted.
        .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 10))
        .overlay {
            if isRowHighlighted {
                RoundedRectangle(cornerRadius: 10)
                    .fill(Color.accentColor.opacity(0.10))
                    .allowsHitTesting(false)
            }
        }
        .contentShape(RoundedRectangle(cornerRadius: 10))
    }

    private var isRowHighlighted: Bool {
        (isMultiSelecting && isSelected) ||
        library.selectedEntryURL?.standardizedFileURL == entry.url.standardizedFileURL
    }

    private var fileIconName: String {
        if entry.isDirectory { return "folder.fill" }
        switch entry.url.pathExtension.lowercased() {
        case "mscz", "mscx": return "music.note"
        case "pdf": return "doc.richtext"
        case "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff": return "photo"
        default: return "doc"
        }
    }

    private var fileIconColor: Color {
        if entry.isDirectory { return .accentColor }
        switch entry.url.pathExtension.lowercased() {
        case "mscz", "mscx": return .accentColor
        case "pdf": return .red
        case "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff": return .purple
        default: return .secondary
        }
    }
}

private struct BrowserThumbnailCard: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    let entry: BrowserEntry
    let isMultiSelecting: Bool
    let isSelected: Bool
    @Binding var isTrashRevealed: Bool
    let onActivate: () -> Void
    let onRename: () -> Void
    let onCopyToMyScore: () -> Void
    let onDragBegan: () -> Void
    let onDragEnded: () -> Void
    let onDropCompleted: () -> Void
    @State private var suppressNextActivation = false
    @State private var swipeDragTranslation: CGFloat = 0

    private let trashRevealWidth: CGFloat = 96
    private var canSwipeToTrash: Bool { !isMultiSelecting && !library.isShowingTrash }
    private var restingSwipeOffset: CGFloat { isTrashRevealed ? -trashRevealWidth : 0 }
    private var displayedSwipeOffset: CGFloat {
        guard canSwipeToTrash else { return 0 }
        return min(0, max(-trashRevealWidth, restingSwipeOffset + swipeDragTranslation))
    }
    private var trashRevealProgress: CGFloat { min(1, max(0, abs(displayedSwipeOffset) / trashRevealWidth)) }

    var body: some View {
        LibraryDragSourceContainer(url: entry.url, onDragBegan: onDragBegan, onDragEnded: onDragEnded) {
            ZStack(alignment: .trailing) {
                if canSwipeToTrash {
                    Button {
                        withAnimation(.easeOut(duration: 0.18)) { isTrashRevealed = false }
                        library.moveItemsToTrash([entry.url])
                    } label: {
                        Image(systemName: "trash.fill")
                            .font(.system(size: 21, weight: .semibold))
                            .foregroundStyle(.white)
                            .frame(width: 88, height: 70)
                            .background(Color.red)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                            .scaleEffect(trashRevealProgress)
                            .opacity(trashRevealProgress)
                    }
                    .buttonStyle(.plain)
                    .allowsHitTesting(trashRevealProgress > 0.02)
                    .accessibilityLabel("Move \(entry.displayName) to Trash")
                }

                VStack(alignment: .leading, spacing: 0) {
                ZStack {
                    RoundedRectangle(cornerRadius: 9)
                        .fill(Color(uiColor: .secondarySystemGroupedBackground))
    
                    if entry.isDirectory {
                        Image(systemName: "folder.fill")
                            .font(.system(size: 88, weight: .regular))
                            .foregroundStyle(Color.accentColor)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                            .accessibilityHidden(true)
                    } else {
                        LibraryGeneratedThumbnail(url: entry.url)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                }
                .overlay(alignment: .topTrailing) {
                    if isMultiSelecting {
                        Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                            .font(.title2)
                            .symbolRenderingMode(.palette)
                            .foregroundStyle(isSelected ? Color.accentColor : Color.secondary, Color(uiColor: .systemBackground))
                            .padding(9)
                    }
                }
                .frame(height: 164)
                .clipShape(RoundedRectangle(cornerRadius: 9))
                .padding(.bottom, 10)
                .contentShape(Rectangle())
                .onTapGesture(perform: activateFromThumbnail)
    
                VStack(alignment: .leading, spacing: 2) {
                    Text(entry.displayName)
                        .font(.subheadline.weight(.medium))
                        .lineLimit(2)
                        .truncationMode(.tail)
                        .contentShape(Rectangle())
                        .onTapGesture(perform: activateFromThumbnail)
                    if let metadata = entry.scoreMetadata {
                        Text("Key: \(metadata.key ?? "—")     BPM: \(metadata.bpm.map { String($0) } ?? "—")")
                            .font(.caption2.weight(.medium))
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(height: 52, alignment: .topLeading)
    
                HStack {
                    Text(entry.isDirectory ? "Folder" : entry.fileType)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Spacer()
                    if !isMultiSelecting {
                        LibraryItemActionMenu(
                            url: entry.url,
                            isDirectory: entry.isDirectory,
                            onRename: onRename,
                            isSharedScore: library.isShowingSharedSetlists,
                            onCopyToMyScore: onCopyToMyScore
                        )
                    }
                }
                .padding(.top, 5)
            }
            .padding(11)
            .frame(height: 246)
            .background(
                (isMultiSelecting && isSelected)
                    ? Color.accentColor.opacity(0.10)
                    : (library.selectedEntryURL?.standardizedFileURL == entry.url.standardizedFileURL
                        ? Color.accentColor.opacity(0.10)
                        : Color(uiColor: .secondarySystemGroupedBackground)),
                in: RoundedRectangle(cornerRadius: 13)
            )
            .overlay {
                RoundedRectangle(cornerRadius: 13)
                    .strokeBorder(
                        isSelected && isMultiSelecting ? Color.accentColor.opacity(0.55) : Color.clear,
                        lineWidth: 1.5
                    )
            }
            .offset(x: displayedSwipeOffset)
            .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
                defer { onDropCompleted() }
                guard entry.isDirectory else { return false }
                return library.acceptDrop(providers, into: entry.url)
            }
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
            .environmentObject(library)
        }
    }
    }

    private func activateFromThumbnail() {
        if suppressNextActivation {
            suppressNextActivation = false
            return
        }
        if isTrashRevealed {
            withAnimation(.easeOut(duration: 0.18)) { isTrashRevealed = false }
            return
        }
        onActivate()
    }
}


/// Native contextual actions for items in the library and Trash.
struct LibraryItemActionMenu: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    let url: URL
    let isDirectory: Bool
    /// Optional because the sidebar folder tree exposes Trash only; rename is available from the main browser rows/cards.
    var onRename: (() -> Void)? = nil
    var isSharedScore = false
    var onCopyToMyScore: (() -> Void)? = nil

    private var itemName: String {
        isDirectory ? url.lastPathComponent : ScoreDisplayName.forURL(url)
    }

    private var isTrashItem: Bool { library.isTrashItem(url) }
    var body: some View {
        Menu {
            if isTrashItem {
                Button {
                    library.recoverItemsFromTrash([url], deferConflictAlertForMenuDismissal: true)
                } label: {
                    Label("Recover", systemImage: "arrow.uturn.backward")
                }
            } else if isSharedScore || library.isShowingSharedSetlists {
                if !isDirectory, let onCopyToMyScore {
                    Button(action: onCopyToMyScore) {
                        Label("Copy to My Score", systemImage: "doc.on.doc")
                    }
                }
                Button(role: .destructive) {
                    library.moveItemsToTrash([url])
                } label: {
                    Label("Move to Trash", systemImage: "trash")
                }
            } else {
                if let onRename {
                    Button(action: onRename) {
                        Label("Rename", systemImage: "pencil")
                    }
                }

                Button(role: .destructive) {
                    library.moveItemsToTrash([url])
                } label: {
                    Label("Move to Trash", systemImage: "trash")
                }
            }
        } label: {
            Image(systemName: "ellipsis")
                .font(.body.weight(.semibold))
                .foregroundStyle(.secondary)
                .frame(width: 32, height: 32)
                .contentShape(Rectangle())
        }
        .accessibilityLabel("Actions for \(isDirectory ? "folder" : "file") \(itemName)")
    }
}


/// Generates and caches real thumbnails for user-imported score and document files.
/// MuseScore's embedded Thumbnails/thumbnail.png is preferred for MSCZ archives.
private final class LibraryThumbnailModel: ObservableObject {
    @Published var image: UIImage?

    private static let cache = NSCache<NSString, UIImage>()
    private static let workQueue = DispatchQueue(label: "MeloScore.thumbnail-renderer", qos: .utility)
    private let url: URL

    init(url: URL) {
        self.url = url
        let key = Self.cacheKey(for: url) as NSString
        if let cached = Self.cache.object(forKey: key) {
            image = cached
            return
        }

        Self.workQueue.async { [weak self] in
            let generated = Self.makeThumbnail(for: url)
            if let generated {
                Self.cache.setObject(generated, forKey: key)
            }
            DispatchQueue.main.async {
                self?.image = generated
            }
        }
    }

    private static func cacheKey(for url: URL) -> String {
        let values = try? url.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey])
        let modified = values?.contentModificationDate?.timeIntervalSince1970 ?? 0
        let size = values?.fileSize ?? 0
        return "\(url.standardizedFileURL.path)|\(size)|\(modified)"
    }

    private static func makeThumbnail(for url: URL) -> UIImage? {
        switch url.pathExtension.lowercased() {
        case "mscz":
            return museScoreThumbnail(for: url)
        case "pdf":
            guard let document = PDFDocument(url: url), let page = document.page(at: 0) else { return nil }
            return page.thumbnail(of: CGSize(width: 720, height: 900), for: .cropBox)
        case "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff":
            guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
            let options: [CFString: Any] = [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: 900
            ]
            guard let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
            return UIImage(cgImage: cgImage)
        default:
            return nil
        }
    }

    private static func museScoreThumbnail(for url: URL) -> UIImage? {
        do {
            let archive = try Data(contentsOf: url, options: .mappedIfSafe)
            let entries = try NativeZIPExtractor.extract(from: archive)
            let thumbnailData = entries.first { name, _ in
                name.lowercased().hasSuffix("thumbnails/thumbnail.png")
            }?.value
            if let thumbnailData, let image = UIImage(data: thumbnailData) { return image }
        } catch {
            print("Could not create MSCZ thumbnail for \(url.lastPathComponent): \(error.localizedDescription)")
        }
        return nil
    }
}

private struct LibraryGeneratedThumbnail: View {
    @StateObject private var model: LibraryThumbnailModel

    init(url: URL) {
        _model = StateObject(wrappedValue: LibraryThumbnailModel(url: url))
    }

    var body: some View {
        Group {
            if let image = model.image {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .padding(8)
            } else {
                Image(systemName: "doc.text.image")
                    .font(.system(size: 48, weight: .light))
                    .foregroundStyle(.tertiary)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityLabel("File thumbnail")
    }
}


/// Folder picker used when copying a file from Shared Scores into My Library.
private struct ScoreCopyDestinationSheet: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    @Environment(\.dismiss) private var dismiss
    let sourceURLs: [URL]

    @State private var selectedDestination: URL
    @State private var newFolderName = ""
    @State private var showingCreateFolder = false

    init(sourceURLs: [URL]) {
        self.sourceURLs = sourceURLs
        _selectedDestination = State(initialValue: URL(fileURLWithPath: "/"))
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
                        library.copyItemsToLibrary(sourceURLs, to: selectedDestination)
                        dismiss()
                    } label: {
                        Image(systemName: "checkmark")
                            .font(.system(size: 19, weight: .semibold))
                            .foregroundStyle(Color.accentColor)
                            .frame(width: 44, height: 44)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Confirm Copy")
                }
            }
            .padding(.horizontal, 12)
            .frame(height: 54)

            ScrollView {
                LazyVStack(alignment: .leading, spacing: 3) {
                    Button {
                        selectedDestination = library.rootURL
                    } label: {
                        HStack(spacing: 9) {
                            Image(systemName: "house.fill").foregroundStyle(.secondary)
                            Text("My Library").font(.subheadline.weight(.medium))
                            Spacer()
                            if selectedDestination.standardizedFileURL == library.rootURL.standardizedFileURL {
                                Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.accentColor)
                            }
                        }
                        .padding(.vertical, 10)
                        .padding(.horizontal, 10)
                        .background(selectedDestination.standardizedFileURL == library.rootURL.standardizedFileURL ? Color.accentColor.opacity(0.12) : Color.clear, in: RoundedRectangle(cornerRadius: 8))
                    }
                    .buttonStyle(.plain)
                    ForEach(library.folderTree) { node in
                        ScoreDestinationFolderRow(node: node, selectedDestination: $selectedDestination)
                    }
                }
                .padding(14)
            }
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .onAppear {
            if selectedDestination.path == "/" { selectedDestination = library.rootURL }
        }
        .alert("Create Folder", isPresented: $showingCreateFolder) {
            TextField("Folder Name", text: $newFolderName)
            Button("Cancel", role: .cancel) { newFolderName = "" }
            Button("Create") {
                if let created = library.createFolder(named: newFolderName, in: selectedDestination) {
                    selectedDestination = created
                } else {
                    library.showNotice("Could Not Create Folder", message: "Enter a valid name and make sure it does not already exist.")
                }
                newFolderName = ""
            }
        }
    }

}

private struct ScoreDestinationFolderRow: View {
    let node: FolderNode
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
                    ScoreDestinationFolderRow(node: child, selectedDestination: $selectedDestination)
                        .padding(.leading, 18)
                }
            }
        }
    }
}
