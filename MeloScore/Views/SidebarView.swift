import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// Measures intrinsic row width separately from the panel width, allowing the
/// sidebar to shrink again after a long folder is renamed or removed.
private struct SidebarIntrinsicWidthPreferenceKey: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}

private struct SidebarContentHeightPreferenceKey: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}

private func sidebarScrollAxes(horizontal: Bool, vertical: Bool) -> Axis.Set {
    var axes: Axis.Set = []
    if horizontal { axes.insert(.horizontal) }
    if vertical { axes.insert(.vertical) }
    return axes
}

struct SidebarView: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    @EnvironmentObject private var accessController: LibraryAccessController
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    @Binding var showingSetlistBrowser: Bool

    /// Both visible Trash rows accept either kind of internal item. The source
    /// URL decides which independent Trash receives it.
    private func acceptDropIntoMatchingTrash(_ providers: [NSItemProvider]) -> Bool {
        let fileURLType = UTType.fileURL.identifier
        let candidates = providers.filter { $0.hasItemConformingToTypeIdentifier(fileURLType) }
        guard !candidates.isEmpty else { return false }

        let scoreStore = library
        let setlistStore = setlistLibrary
        let browserBinding = $showingSetlistBrowser

        for provider in candidates {
            provider.loadObject(ofClass: NSURL.self) { object, error in
                guard error == nil, let nsURL = object as? NSURL else { return }
                let sourceURL = (nsURL as URL).standardizedFileURL

                Task { @MainActor in
                    if scoreStore.canMoveToTrash(sourceURL) {
                        scoreStore.moveItemsToTrash([sourceURL])
                        scoreStore.selectTrash()
                        browserBinding.wrappedValue = false
                    } else if setlistStore.canMoveToTrash(sourceURL) {
                        browserBinding.wrappedValue = true
                        setlistStore.requestMoveToTrash([sourceURL])
                    }
                }
            }
        }
        return true
    }

    var body: some View {
        GeometryReader { geometry in
            VStack(spacing: 0) {
                FolderPanel(
                    showingSetlistBrowser: $showingSetlistBrowser,
                    onTrashDrop: acceptDropIntoMatchingTrash
                )
                    .frame(height: geometry.size.height * 0.57)
                Divider()
                SetlistPanel(
                    showingSetlistBrowser: $showingSetlistBrowser,
                    onTrashDrop: acceptDropIntoMatchingTrash
                )
                    .frame(maxHeight: .infinity)
            }
            .background(Color(uiColor: .secondarySystemGroupedBackground))
        }
    }
}

private struct FolderPanel: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    @EnvironmentObject private var accessController: LibraryAccessController
    @Binding var showingSetlistBrowser: Bool
    let onTrashDrop: ([NSItemProvider]) -> Bool
    @State private var isTrashDropTargeted = false
    @State private var collapsedFolderPaths: Set<String> = []
    @State private var intrinsicContentWidth: CGFloat = 0
    @State private var scrollContentHeight: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 9) {
                Image(systemName: "music.note")
                    .foregroundStyle(Color.accentColor)
                Text(accessController.appDisplayName)
                    .font(.headline)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16)
            .padding(.top, 18)
            .padding(.bottom, 12)

            ScrollViewReader { proxy in
                GeometryReader { scrollGeometry in
                    let contentWidth = max(scrollGeometry.size.width, intrinsicContentWidth + 18)
                    let minimumRowWidth = max(0, contentWidth - 18)
                    let needsHorizontalScroll = contentWidth > scrollGeometry.size.width + 1
                    let needsVerticalScroll = scrollContentHeight > scrollGeometry.size.height + 1
                    let axes = sidebarScrollAxes(horizontal: needsHorizontalScroll, vertical: needsVerticalScroll)

                    ScrollView(axes) {
                        VStack(alignment: .leading, spacing: 5) {
                            FolderTreeRow(
                                title: "My Library",
                                url: library.rootURL,
                                depth: 0,
                                isSelected: !showingSetlistBrowser && !library.isShowingTrash && !library.isShowingSharedSetlists && library.selectedFolderURL.standardizedFileURL == library.rootURL.standardizedFileURL,
                                children: library.folderTree,
                                isBrowserActive: !showingSetlistBrowser,
                                collapsedFolderPaths: $collapsedFolderPaths,
                                minimumRowWidth: minimumRowWidth
                            ) { url in
                                showingSetlistBrowser = false
                                library.selectFolder(url)
                            }

                            FolderTreeRow(
                                title: "Shared Scores",
                                url: library.sharedSetlistsURL,
                                depth: 0,
                                isSelected: !showingSetlistBrowser && library.isShowingSharedSetlists && library.selectedFolderURL.standardizedFileURL == library.sharedSetlistsURL.standardizedFileURL,
                                children: library.sharedFolderTree,
                                isBrowserActive: !showingSetlistBrowser,
                                isSharedTree: true,
                                collapsedFolderPaths: $collapsedFolderPaths,
                                minimumRowWidth: minimumRowWidth
                            ) { url in
                                showingSetlistBrowser = false
                                library.selectFolder(url)
                            }
                            .padding(.top, 2)

                            Button {
                                showingSetlistBrowser = false
                                library.selectTrash()
                            } label: {
                                HStack(spacing: 8) {
                                    Image(systemName: "trash.fill")
                                        .foregroundStyle(.red)
                                        .frame(width: 18)
                                    Text("Trash")
                                        .font(.subheadline)
                                        .foregroundStyle(.primary)
                                    Spacer(minLength: 0)
                                    if library.trashItemCount > 0 {
                                        Text("\(library.trashItemCount)")
                                            .font(.caption.monospacedDigit())
                                            .foregroundStyle(.secondary)
                                    }
                                }
                                .padding(.vertical, 8)
                                .padding(.horizontal, 8)
                                .fixedSize(horizontal: true, vertical: false)
                                .background(GeometryReader { rowGeometry in
                                    Color.clear.preference(key: SidebarIntrinsicWidthPreferenceKey.self, value: rowGeometry.size.width)
                                })
                                .frame(minWidth: minimumRowWidth, alignment: .leading)
                                .background(isTrashDropTargeted ? Color.red.opacity(0.18) : (library.isShowingTrash && !showingSetlistBrowser ? Color.accentColor.opacity(0.12) : Color.clear), in: RoundedRectangle(cornerRadius: 8))
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .onDrop(of: [UTType.fileURL.identifier], isTargeted: $isTrashDropTargeted) { providers in
                                defer { isTrashDropTargeted = false }
                                return onTrashDrop(providers)
                            }
                            .padding(.top, 5)
                        }
                        .padding(.horizontal, 9)
                        .padding(.bottom, 12)
                        // Keep the nine-point side margins. All rows share the
                        // same width, based on the longest currently visible label.
                        .frame(width: contentWidth, alignment: .leading)
                        .fixedSize(horizontal: true, vertical: true)
                        .background(GeometryReader { contentGeometry in
                            Color.clear.preference(key: SidebarContentHeightPreferenceKey.self, value: contentGeometry.size.height)
                        })
                        // A non-scrollable ScrollView can center short content in its viewport.
                        // Keep the tree at the top by making its container at least viewport-height,
                        // while measuring the intrinsic content height above for overflow detection.
                        .frame(minHeight: scrollGeometry.size.height, alignment: .topLeading)
                    }
                    .onPreferenceChange(SidebarIntrinsicWidthPreferenceKey.self) { width in
                        if abs(intrinsicContentWidth - width) > 0.5 {
                            intrinsicContentWidth = width
                        }
                    }
                    .onPreferenceChange(SidebarContentHeightPreferenceKey.self) { height in
                        if abs(scrollContentHeight - height) > 0.5 {
                            scrollContentHeight = height
                        }
                    }
                    .onChange(of: library.folderTreeScrollTargetPath) { _, path in
                        guard let path else { return }
                        let targetURL = URL(fileURLWithPath: path).standardizedFileURL
                        // Reveal the target by expanding its ancestor folders first.
                        collapsedFolderPaths.subtract(ancestorFolderPaths(for: targetURL))
                        DispatchQueue.main.async {
                            withAnimation(.easeInOut(duration: 0.25)) {
                                proxy.scrollTo(path, anchor: .bottom)
                            }
                        }
                    }
                    .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
                        showingSetlistBrowser = false
                        return library.acceptDrop(providers, into: library.rootURL)
                    }
                }
            }
        }
    }

    private func ancestorFolderPaths(for target: URL) -> Set<String> {
        let target = target.standardizedFileURL
        let roots = [library.rootURL.standardizedFileURL, library.sharedSetlistsURL.standardizedFileURL]
        guard let root = roots.first(where: { target.path == $0.path || target.path.hasPrefix($0.path + "/") }) else { return [] }
        let rootPath = root.path

        var result: Set<String> = [rootPath]
        var current = target.deletingLastPathComponent().standardizedFileURL
        while current.path != rootPath && current.path.hasPrefix(rootPath + "/") {
            result.insert(current.path)
            let parent = current.deletingLastPathComponent().standardizedFileURL
            if parent.path == current.path { break }
            current = parent
        }
        return result
    }
}

private struct FolderTreeRow: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    let title: String
    let url: URL
    let depth: Int
    let isSelected: Bool
    let children: [FolderNode]
    let isBrowserActive: Bool
    var isSharedTree: Bool = false
    @Binding var collapsedFolderPaths: Set<String>
    let minimumRowWidth: CGFloat
    let onSelect: (URL) -> Void

    private var path: String { url.standardizedFileURL.path }
    private var hasChildren: Bool { !children.isEmpty }
    private var canToggleExpansion: Bool { depth > 0 && hasChildren }
    private var isExpanded: Bool { !collapsedFolderPaths.contains(path) }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                if canToggleExpansion {
                    Button {
                        if isExpanded {
                            collapsedFolderPaths.insert(path)
                        } else {
                            collapsedFolderPaths.remove(path)
                        }
                    } label: {
                        Image(systemName: isExpanded ? "minus" : "plus")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(.secondary)
                            .frame(width: 15, height: 24)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(isExpanded ? "Collapse \(title)" : "Expand \(title)")
                } else {
                    Color.clear.frame(width: 15, height: 24)
                }

                Button {
                    onSelect(url)
                } label: {
                    HStack(spacing: 7) {
                        Image(systemName: "folder.fill")
                            .foregroundStyle(isSelected ? Color.accentColor : Color.secondary)
                            .frame(width: 18)
                        Text(title)
                            .font(.subheadline)
                            .fixedSize(horizontal: true, vertical: false)
                            .background(GeometryReader { textGeometry in
                                Color.clear.preference(
                                    key: SidebarIntrinsicWidthPreferenceKey.self,
                                    value: textGeometry.size.width + 58 + CGFloat(depth) * 13
                                )
                            })
                        Spacer(minLength: 0)
                    }
                    .frame(minWidth: max(0, minimumRowWidth - CGFloat(depth) * 13 - 33), alignment: .leading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .onDrag { library.dragProvider(for: url) }
            }
            .padding(.vertical, 3)
            .padding(.leading, CGFloat(depth) * 13 + 8)
            .padding(.trailing, 4)
            .frame(minWidth: minimumRowWidth, alignment: .leading)
            .background(isSelected ? Color.accentColor.opacity(0.12) : Color.clear, in: RoundedRectangle(cornerRadius: 8))
            .contentShape(Rectangle())
            .id(path)
            .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
                library.acceptDrop(providers, into: url)
            }

            if hasChildren && (depth == 0 || isExpanded) {
                ForEach(children) { node in
                    FolderTreeRow(
                        title: node.name,
                        url: node.url,
                        depth: depth + 1,
                        isSelected: isBrowserActive && !library.isShowingTrash
                            && library.isShowingSharedSetlists == isSharedTree
                            && library.selectedFolderURL.standardizedFileURL == node.url.standardizedFileURL,
                        children: node.children,
                        isBrowserActive: isBrowserActive,
                        isSharedTree: isSharedTree,
                        collapsedFolderPaths: $collapsedFolderPaths,
                        minimumRowWidth: minimumRowWidth,
                        onSelect: onSelect
                    )
                }
            }
        }
    }
}

private struct SetlistPanel: View {
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    @Binding var showingSetlistBrowser: Bool
    let onTrashDrop: ([NSItemProvider]) -> Bool
    @State private var isTrashDropTargeted = false
    @State private var collapsedFolderPaths: Set<String> = []
    @State private var intrinsicContentWidth: CGFloat = 0
    @State private var scrollContentHeight: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 9) {
                Image(systemName: "music.note.list")
                    .foregroundStyle(Color.accentColor)
                Text("Setlist Library")
                    .font(.headline)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16)
            .padding(.top, 15)
            .padding(.bottom, 12)

            GeometryReader { scrollGeometry in
                let contentWidth = max(scrollGeometry.size.width, intrinsicContentWidth + 18)
                let minimumRowWidth = max(0, contentWidth - 18)
                let needsHorizontalScroll = contentWidth > scrollGeometry.size.width + 1
                let needsVerticalScroll = scrollContentHeight > scrollGeometry.size.height + 1
                let axes = sidebarScrollAxes(horizontal: needsHorizontalScroll, vertical: needsVerticalScroll)

                ScrollView(axes) {
                    VStack(alignment: .leading, spacing: 5) {
                        SetlistFolderTreeRow(
                            title: "My Setlists",
                            url: setlistLibrary.rootURL,
                            depth: 0,
                            isSelected: showingSetlistBrowser && !setlistLibrary.isShowingTrash && setlistLibrary.selectedFolderURL.standardizedFileURL == setlistLibrary.rootURL.standardizedFileURL,
                            children: setlistLibrary.folderTree,
                            collapsedFolderPaths: $collapsedFolderPaths,
                            minimumRowWidth: minimumRowWidth
                        ) { url in
                            showingSetlistBrowser = true
                            setlistLibrary.selectFolder(url)
                        }

                        SetlistFolderTreeRow(
                            title: "Shared Setlists",
                            url: setlistLibrary.sharedSetlistsURL,
                            depth: 0,
                            isSelected: showingSetlistBrowser && setlistLibrary.isShowingSharedSetlists && setlistLibrary.selectedFolderURL.standardizedFileURL == setlistLibrary.sharedSetlistsURL.standardizedFileURL,
                            children: setlistLibrary.sharedFolderTree,
                            collapsedFolderPaths: $collapsedFolderPaths,
                            minimumRowWidth: minimumRowWidth
                        ) { url in
                            showingSetlistBrowser = true
                            setlistLibrary.selectFolder(url)
                        }

                        Button {
                            showingSetlistBrowser = true
                            setlistLibrary.selectTrash()
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: "trash.fill")
                                    .foregroundStyle(.red)
                                    .frame(width: 18)
                                Text("Trash")
                                    .font(.subheadline)
                                    .foregroundStyle(.primary)
                                Spacer(minLength: 0)
                                if setlistLibrary.trashItemCount > 0 {
                                    Text("\(setlistLibrary.trashItemCount)")
                                        .font(.caption.monospacedDigit())
                                        .foregroundStyle(.secondary)
                                }
                            }
                            .padding(.vertical, 8)
                            .padding(.horizontal, 8)
                            .fixedSize(horizontal: true, vertical: false)
                            .background(GeometryReader { rowGeometry in
                                Color.clear.preference(key: SidebarIntrinsicWidthPreferenceKey.self, value: rowGeometry.size.width)
                            })
                            .frame(minWidth: minimumRowWidth, alignment: .leading)
                            .background(isTrashDropTargeted ? Color.red.opacity(0.18) : (setlistLibrary.isShowingTrash && showingSetlistBrowser ? Color.accentColor.opacity(0.12) : Color.clear), in: RoundedRectangle(cornerRadius: 8))
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .onDrop(of: [UTType.fileURL.identifier], isTargeted: $isTrashDropTargeted) { providers in
                            defer { isTrashDropTargeted = false }
                            return onTrashDrop(providers)
                        }
                        .padding(.top, 5)
                    }
                    .padding(.horizontal, 9)
                    .padding(.bottom, 12)
                    .frame(width: contentWidth, alignment: .leading)
                    .fixedSize(horizontal: true, vertical: true)
                    .background(GeometryReader { contentGeometry in
                        Color.clear.preference(key: SidebarContentHeightPreferenceKey.self, value: contentGeometry.size.height)
                    })
                    // Keep short Setlist trees top-aligned when scrolling is disabled.
                    .frame(minHeight: scrollGeometry.size.height, alignment: .topLeading)
                }
                .onPreferenceChange(SidebarIntrinsicWidthPreferenceKey.self) { width in
                    if abs(intrinsicContentWidth - width) > 0.5 {
                        intrinsicContentWidth = width
                    }
                }
                .onPreferenceChange(SidebarContentHeightPreferenceKey.self) { height in
                    if abs(scrollContentHeight - height) > 0.5 {
                        scrollContentHeight = height
                    }
                }
                .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
                    showingSetlistBrowser = true
                    return setlistLibrary.acceptDrop(providers, into: setlistLibrary.rootURL)
                }
            }
        }
    }
}

private struct SetlistFolderTreeRow: View {
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    let title: String
    let url: URL
    let depth: Int
    let isSelected: Bool
    let children: [SetlistFolderNode]
    @Binding var collapsedFolderPaths: Set<String>
    let minimumRowWidth: CGFloat
    let onSelect: (URL) -> Void

    private var path: String { url.standardizedFileURL.path }
    private var hasChildren: Bool { !children.isEmpty }
    private var canToggleExpansion: Bool { depth > 0 && hasChildren }
    private var isExpanded: Bool { !collapsedFolderPaths.contains(path) }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                if canToggleExpansion {
                    Button {
                        if isExpanded {
                            collapsedFolderPaths.insert(path)
                        } else {
                            collapsedFolderPaths.remove(path)
                        }
                    } label: {
                        Image(systemName: isExpanded ? "minus" : "plus")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(.secondary)
                            .frame(width: 15, height: 24)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(isExpanded ? "Collapse \(title)" : "Expand \(title)")
                } else {
                    Color.clear.frame(width: 15, height: 24)
                }

                Button {
                    onSelect(url)
                } label: {
                    HStack(spacing: 7) {
                        Image(systemName: "folder.fill")
                            .foregroundStyle(isSelected ? Color.accentColor : Color.secondary)
                            .frame(width: 18)
                        Text(title)
                            .font(.subheadline)
                            .fixedSize(horizontal: true, vertical: false)
                            .background(GeometryReader { textGeometry in
                                Color.clear.preference(
                                    key: SidebarIntrinsicWidthPreferenceKey.self,
                                    value: textGeometry.size.width + 58 + CGFloat(depth) * 13
                                )
                            })
                        Spacer(minLength: 0)
                    }
                    .frame(minWidth: max(0, minimumRowWidth - CGFloat(depth) * 13 - 33), alignment: .leading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .onDrag { setlistLibrary.dragProvider(for: url) }
            }
            .padding(.vertical, 3)
            .padding(.leading, CGFloat(depth) * 13 + 8)
            .padding(.trailing, 4)
            .frame(minWidth: minimumRowWidth, alignment: .leading)
            .background(isSelected ? Color.accentColor.opacity(0.12) : Color.clear, in: RoundedRectangle(cornerRadius: 8))
            .contentShape(Rectangle())
            .id(path)
            .onDrop(of: [UTType.fileURL.identifier], isTargeted: nil) { providers in
                setlistLibrary.acceptDrop(providers, into: url)
            }

            if hasChildren && (depth == 0 || isExpanded) {
                ForEach(children) { node in
                    SetlistFolderTreeRow(
                        title: node.name,
                        url: node.url,
                        depth: depth + 1,
                        isSelected: !setlistLibrary.isShowingTrash && setlistLibrary.selectedFolderURL.standardizedFileURL == node.url.standardizedFileURL,
                        children: node.children,
                        collapsedFolderPaths: $collapsedFolderPaths,
                        minimumRowWidth: minimumRowWidth,
                        onSelect: onSelect
                    )
                }
            }
        }
    }
}
