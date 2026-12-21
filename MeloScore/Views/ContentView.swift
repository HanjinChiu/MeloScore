import SwiftUI
import UIKit
import UniformTypeIdentifiers

struct ContentView: View {
    @EnvironmentObject private var library: ScoreLibraryStore
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    @EnvironmentObject private var incomingDocumentRouter: IncomingDocumentRouter
    @EnvironmentObject private var accessController: LibraryAccessController
    @State private var layout: BrowserLayout = .list
    @State private var showingImporter = false
    @State private var showingFolderPicker = false
    @State private var showingSettings = false
    @State private var openUnlockDetailsWhenSettingsAppears = false
    @State private var showingSetlistBrowser = false
    @AppStorage("MeloScore.KeepScreenAwake") private var keepScreenAwake = true
    @Environment(\.scenePhase) private var scenePhase

    private var importerTypes: [UTType] {
        let scoreAndDocumentTypes: [UTType] = ["mscz", "mscx", "pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"].compactMap {
            UTType(filenameExtension: $0, conformingTo: .data)
        }
        return scoreAndDocumentTypes + [.zip]
    }

    private func updateIdleTimer() {
        let isReaderOpen = library.selectedEntryURL != nil || setlistLibrary.selectedSetlistURL != nil
        UIApplication.shared.isIdleTimerDisabled = keepScreenAwake && isReaderOpen && scenePhase == .active
    }

    private func consumeIncomingDocumentIfNeeded() {
        guard let request = incomingDocumentRouter.request else { return }
        let fileExtension = request.url.pathExtension.lowercased()

        // A shared Setlist must enter the Setlist Library import/preview flow.
        // Keep the request queued until SetlistBrowserView has copied the
        // security-scoped provider URL into a temporary local file.
        if fileExtension == "msset" {
            showingSetlistBrowser = true
            library.selectedEntryURL = nil
            setlistLibrary.selectedSetlistURL = nil
            return
        }

        incomingDocumentRouter.clear(request.id)

        // External score/document files are copied into the app's own MeloScore
        // library before opening. The original file in Files or another provider
        // is never modified.
        showingSetlistBrowser = false
        setlistLibrary.selectedSetlistURL = nil

        if fileExtension == "zip" {
            library.importFiles([request.url])
        } else {
            do {
                try library.importExternalFile(from: request.url)
            } catch is ScoreLibraryQuotaError {
                library.showReachedScoresLimit()
            } catch {
                library.showNotice("Could Not Open File", message: error.localizedDescription)
            }
        }
    }

    private var alertIsPresented: Binding<Bool> {
        Binding(
            get: { library.activeAlert != nil },
            set: { isPresented in
                guard !isPresented, let dismissedAlertID = library.activeAlert?.id else { return }
                // SwiftUI can set this Binding to false while it is updating the
                // view hierarchy. Defer the @Published mutation until the next
                // main-queue turn to avoid publishing during a view update.
                DispatchQueue.main.async {
                    guard library.activeAlert?.id == dismissedAlertID else { return }
                    library.dismissActiveAlert()
                }
            }
        )
    }

    var body: some View {
        GeometryReader { geometry in
            HStack(spacing: 0) {
                SidebarView(showingSetlistBrowser: $showingSetlistBrowser)
                    .frame(width: min(max(geometry.size.width * 0.27, 250), 330))
                Divider()
                Group {
                    if showingSetlistBrowser {
                        SetlistBrowserView()
                    } else {
                        FileBrowserView(
                            layout: $layout,
                            showingImporter: $showingImporter,
                            showingFolderPicker: $showingFolderPicker,
                            showingSettings: $showingSettings
                        )
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .background(Color(uiColor: .systemGroupedBackground))
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .fullScreenCover(
            isPresented: Binding(
                get: { library.selectedEntryURL != nil || setlistLibrary.selectedSetlistURL != nil },
                set: { isPresented in
                    if !isPresented {
                        library.selectedEntryURL = nil
                        setlistLibrary.selectedSetlistURL = nil
                    }
                }
            ),
            onDismiss: {
                library.selectedEntryURL = nil
                setlistLibrary.selectedSetlistURL = nil
            }
        ) {
            if let setlistURL = setlistLibrary.selectedSetlistURL {
                SetlistReaderScreen(setlistURL: setlistURL)
                    .environmentObject(setlistLibrary)
                    .id(setlistURL.standardizedFileURL.path)
            } else if let scoreURL = library.selectedEntryURL {
                ScoreViewerScreen(fileURL: scoreURL)
                    .id(scoreURL.standardizedFileURL.path)
            }
        }
        .sheet(isPresented: $showingSettings, onDismiss: {
            openUnlockDetailsWhenSettingsAppears = false
        }) {
            SettingsView(initialDestination: openUnlockDetailsWhenSettingsAppears ? .unlock : nil)
                .environmentObject(accessController)
                .environmentObject(FontLibraryStore.shared)
                .presentationDetents([.large])
                .presentationDragIndicator(.hidden)
                .presentationCornerRadius(30)
        }
        .onAppear {
            consumeIncomingDocumentIfNeeded()
            updateIdleTimer()
        }
        .onChange(of: incomingDocumentRouter.request?.id) { _, _ in
            consumeIncomingDocumentIfNeeded()
        }
        .onChange(of: library.selectedEntryURL) { _, _ in updateIdleTimer() }
        .onChange(of: setlistLibrary.selectedSetlistURL) { _, _ in updateIdleTimer() }
        .onChange(of: keepScreenAwake) { _, _ in updateIdleTimer() }
        .onChange(of: scenePhase) { _, phase in
            updateIdleTimer()
            if phase == .active {
                Task { await accessController.refreshStoreStatus() }
            }
        }
        .onOpenURL { url in
            // Fallback for scene-based URL delivery. The application delegate
            // handles document-provider hand-offs that arrive during launch.
            incomingDocumentRouter.receive(url)
        }
        .fileImporter(
            isPresented: $showingImporter,
            allowedContentTypes: importerTypes,
            allowsMultipleSelection: true
        ) { result in
            switch result {
            case .success(let urls):
                library.importFiles(urls)
            case .failure(let error):
                library.showNotice("Import Failed", message: error.localizedDescription)
            }
        }
        .fileDialogConfirmationLabel("Import")
        .fileDialogMessage("Select scores, supported documents, or ZIP archives to import.")
        // UIDocumentPickerViewController must be presented by a real UIKit
        // presenter. Embedding the picker itself inside SwiftUI .sheet caused
        // the Files UI to flash and immediately disappear on some iPadOS builds.
        .background {
            if showingFolderPicker {
                FolderDocumentPicker(
                    isPresented: $showingFolderPicker,
                    onPick: { urls in
                        showingFolderPicker = false
                        library.importFiles(urls)
                    },
                    onCancel: {
                        showingFolderPicker = false
                    }
                )
                .frame(width: 0, height: 0)
            }
        }
        .alert(
            library.activeAlert?.title ?? "Notice",
            isPresented: alertIsPresented,
            presenting: library.activeAlert
        ) { alert in
            switch alert.kind {
            case .newFolderInput:
                TextField("Folder Name", text: $library.alertInputText)
                    .textInputAutocapitalization(.words)
                    .autocorrectionDisabled()
                Button("Cancel", role: .cancel) {
                    library.dismissActiveAlert()
                }
                Button("Create") {
                    library.submitNewFolderName(library.alertInputText)
                }
                .disabled(library.alertInputText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)

            case .renameInput:
                TextField(alert.targetIsDirectory ? "Folder Name" : "File Name", text: $library.alertInputText)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                Button("Cancel", role: .cancel) {
                    library.dismissActiveAlert()
                }
                Button("Save") {
                    guard let targetURL = alert.targetURL else {
                        library.dismissActiveAlert()
                        library.showNotice("Could Not Rename Item", message: "The selected item is no longer available.")
                        return
                    }
                    library.submitRename(targetURL, to: library.alertInputText)
                }
                .disabled(library.alertInputText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)

            case .reachedScoresLimit:
                Button("Cancel", role: .cancel) {
                    library.dismissActiveAlert()
                }
                Button("Details") {
                    library.dismissActiveAlert()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                        openUnlockDetailsWhenSettingsAppears = true
                        showingSettings = true
                    }
                }

            case .notice:
                Button("OK", role: .cancel) {
                    library.dismissActiveAlert()
                }

            case .recoveryConflict:
                Button("Cancel", role: .cancel) {
                    library.cancelPendingRecovery()
                }
                Button("Recover with New Names", role: .destructive) {
                    library.confirmRecoveryWithRenamedConflicts()
                }

            case .emptyTrashConfirmation:
                Button("Cancel", role: .cancel) {
                    library.dismissActiveAlert()
                }
                Button("Empty Trash", role: .destructive) {
                    library.emptyTrash()
                }
            }
        } message: { alert in
            if let message = alert.message, !message.isEmpty {
                Text(message)
            }
        }
    }
}


/// Presents the native iPadOS folder picker directly from a UIKit view
/// controller. Apple documents presenting UIDocumentPickerViewController via
/// UIViewController.present(_:animated:completion:); it should not itself be
/// embedded as the content of a SwiftUI sheet.
@MainActor
private struct FolderDocumentPicker: UIViewControllerRepresentable {
    @Binding var isPresented: Bool
    let onPick: ([URL]) -> Void
    let onCancel: () -> Void

    func makeUIViewController(context: Context) -> FolderPickerAnchorViewController {
        let controller = FolderPickerAnchorViewController()
        controller.onDidAppear = { [weak coordinator = context.coordinator, weak controller] in
            guard let controller else { return }
            coordinator?.presentPickerIfNeeded(from: controller)
        }
        return controller
    }

    func updateUIViewController(_ uiViewController: FolderPickerAnchorViewController, context: Context) {
        context.coordinator.parent = self
        if isPresented {
            context.coordinator.presentPickerIfNeeded(from: uiViewController)
        } else {
            context.coordinator.dismissPickerIfNeeded()
        }
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }

    static func dismantleUIViewController(
        _ uiViewController: FolderPickerAnchorViewController,
        coordinator: Coordinator
    ) {
        coordinator.dismissPickerIfNeeded()
        uiViewController.onDidAppear = nil
    }

    @MainActor
    final class Coordinator: NSObject, UIDocumentPickerDelegate {
        var parent: FolderDocumentPicker
        private weak var presenter: UIViewController?
        private var activePicker: UIDocumentPickerViewController?
        private var isPresenting = false

        init(parent: FolderDocumentPicker) {
            self.parent = parent
        }

        func presentPickerIfNeeded(from presenter: UIViewController) {
            self.presenter = presenter
            guard parent.isPresented,
                  presenter.viewIfLoaded?.window != nil,
                  activePicker == nil,
                  !isPresenting,
                  presenter.presentedViewController == nil else { return }

            let picker = UIDocumentPickerViewController(
                forOpeningContentTypes: [.folder],
                asCopy: false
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
                    self?.parent.onPick(urls)
                }
            } else {
                parent.onPick(urls)
            }
        }

        func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
            let picker = activePicker
            activePicker = nil
            if picker?.presentingViewController != nil {
                picker?.dismiss(animated: true) { [weak self] in
                    self?.parent.onCancel()
                }
            } else {
                parent.onCancel()
            }
        }
    }
}

@MainActor
private final class FolderPickerAnchorViewController: UIViewController {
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


/// Presents a Setlist as one continuous sequence of score documents.
/// Each source keeps its own page system; boundary swipes move to the adjacent document.
private struct SetlistReaderScreen: View {
    @EnvironmentObject private var setlistLibrary: SetlistLibraryStore
    @Environment(\.dismiss) private var dismiss
    @ObservedObject private var renderCache = SetlistMSCZRenderCache.shared

    let setlistURL: URL
    @State private var readerTracks: [SetlistReaderTrack] = []
    @State private var setlistNamespace = ""
    @State private var didLoadSnapshot = false
    @State private var currentTrackIndex = 0
    @State private var initialPage = 1
    @State private var didFinishPreparing = false
    @State private var trackTransitionDirection = 1
    // Apply the direction change in its own SwiftUI update before replacing the
    // score view. Otherwise the outgoing view can retain the previous transition.
    @State private var trackTransitionRevision = 0
    @State private var pendingTrackIndex: Int?
    @State private var pendingTrackInitialPage = 1
    @State private var sharedHandwritingInitialPage: Int? = 1
    @State private var sharedHandwritingPages: [Int: SetlistSharingService.SharedHandwritingPagePayload] = [:]
    private let trackTransitionDuration: TimeInterval = 0.32

    private var trackTransition: AnyTransition {
        let insertionEdge: Edge = trackTransitionDirection > 0 ? .trailing : .leading
        let removalEdge: Edge = trackTransitionDirection > 0 ? .leading : .trailing
        return .asymmetric(
            insertion: .move(edge: insertionEdge).combined(with: .opacity),
            removal: .move(edge: removalEdge).combined(with: .opacity)
        )
    }


    var body: some View {
        ZStack {
            // Keep the preloader's WKWebViews hosted behind the active score.
            // The host is non-interactive and the foreground reader fully covers
            // it, while later setlist tracks can render without delaying entry.
            SetlistPreloadWebViewHost(webViews: renderCache.preloadingWebViews)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .ignoresSafeArea()
                .allowsHitTesting(false)
                .accessibilityHidden(true)

            Group {
                if !didLoadSnapshot || !didFinishPreparing {
                    setlistPreparingView
                } else if readerTracks.indices.contains(currentTrackIndex) {
                    let track = readerTracks[currentTrackIndex]
                    ScoreViewerScreen(
                        fileURL: track.url,
                        setlistNamespace: setlistNamespace,
                        trackID: track.trackID,
                        libraryScoreID: track.scoreID,
                        initialPage: initialPage,
                        initialTranspositionSemitones: track.savedTransposition,
                        sharedHandwritingInitialPage: sharedHandwritingInitialPage,
                        sharedHandwritingPages: sharedHandwritingPages,
                        onTranspositionChanged: { semitones in
                            setlistLibrary.updateSavedTransposition(semitones, trackID: track.trackID, in: setlistURL)
                        },
                        onSetlistBoundary: { direction in
                            let next = currentTrackIndex + direction
                            guard readerTracks.indices.contains(next) else { return }
                            // Animate each document as a horizontal page turn. A left
                            // swipe advances (incoming from the right); a right swipe
                            // returns to the previous score (incoming from the left).
                            // First publish the new transition direction while the
                            // current score remains mounted. SwiftUI resolves a removal
                            // transition from the outgoing view's previous render; changing
                            // direction and track in one animation transaction can therefore
                            // make the first reverse transition use the stale direction.
                            trackTransitionDirection = direction
                            // Load the complete shared vector layer before inserting
                            // the next score. The PencilKit canvas is a child of the
                            // ScoreViewerScreen, so both are animated by the same
                            // SwiftUI transition transaction.
                            let nextTrack = readerTracks[next]
                            sharedHandwritingPages = setlistLibrary.sharedHandwritingPages(
                                setlistID: setlistNamespace,
                                scoreID: nextTrack.trackID,
                                scoreURL: nextTrack.url
                            )
                            pendingTrackInitialPage = direction > 0 ? 1 : Int.max
                            sharedHandwritingInitialPage = direction > 0 ? 1 : renderCache.finalPageNumber(
                                for: nextTrack.url,
                                setlistID: setlistNamespace,
                                trackID: nextTrack.trackID
                            )
                            pendingTrackIndex = next
                            trackTransitionRevision += 1
                        }
                    )
                    .id("\(currentTrackIndex)-\(track.url.standardizedFileURL.path)-\(initialPage)")
                    .transition(trackTransition)
                } else {
                    VStack(spacing: 14) {
                        Image(systemName: "music.note.list")
                            .font(.system(size: 44, weight: .light))
                            .foregroundStyle(.secondary)
                        Text("This Setlist has no available scores")
                            .font(.headline)
                        Text("The original score files may have been moved or deleted.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                        Button("Back to Setlist Browser") { dismiss() }
                            .buttonStyle(.borderedProminent)
                    }
                    .padding(28)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(uiColor: .systemBackground))
                }
            }
        }
        .task(id: setlistURL.standardizedFileURL.path) {
            currentTrackIndex = 0
            initialPage = 1
            sharedHandwritingInitialPage = 1
            sharedHandwritingPages = [:]
            didLoadSnapshot = false
            didFinishPreparing = false
            readerTracks = []
            setlistNamespace = ""

            guard let snapshot = setlistLibrary.readerSnapshot(for: setlistURL) else {
                didLoadSnapshot = true
                didFinishPreparing = true
                return
            }
            readerTracks = snapshot.tracks
            setlistNamespace = snapshot.setlistID
            if let firstTrack = snapshot.tracks.first {
                sharedHandwritingPages = setlistLibrary.sharedHandwritingPages(
                    setlistID: snapshot.setlistID,
                    scoreID: firstTrack.trackID,
                    scoreURL: firstTrack.url
                )
                sharedHandwritingInitialPage = 1
            }
            didLoadSnapshot = true

            // Wait only for the first visible MSCZ. Remaining tracks are warmed
            // sequentially in the background so opening a long Setlist is faster.
            await renderCache.prepareSetlist(tracks: readerTracks, setlistID: setlistNamespace)
            if !Task.isCancelled {
                didFinishPreparing = true
            }
        }
        .onChange(of: trackTransitionRevision) { _, _ in
            // This runs after SwiftUI has rendered the direction update above,
            // so both the outgoing and incoming score use the requested direction.
            guard let next = pendingTrackIndex, readerTracks.indices.contains(next) else {
                pendingTrackIndex = nil
                return
            }
            let nextInitialPage = pendingTrackInitialPage
            pendingTrackIndex = nil
            withAnimation(.easeInOut(duration: trackTransitionDuration)) {
                initialPage = nextInitialPage
                currentTrackIndex = next
            }
        }
        .onDisappear {
            renderCache.clear(tracks: readerTracks, setlistID: setlistNamespace)
        }
    }

    private var setlistPreparingView: some View {
        VStack(spacing: 14) {
            HStack {
                Button {
                    dismiss()
                } label: {
                    Label("Back to Setlist Browser", systemImage: "chevron.left")
                        .font(.body.weight(.semibold))
                }
                .buttonStyle(.plain)
                Spacer()
            }
            .padding(.horizontal, 22)
            .padding(.top, 12)

            Spacer()
            Image(systemName: "music.note.list")
                .font(.system(size: 40, weight: .light))
                .foregroundStyle(.secondary)
            Text("Preparing Setlist")
                .font(.headline)
            if renderCache.totalCount > 0 {
                ProgressView(value: renderCache.progress)
                    .frame(maxWidth: 280)
                Text("Preparing the scores...")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            } else {
                ProgressView()
            }
            Spacer()
            Spacer().frame(height: 20)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(uiColor: .systemBackground))
    }
}
