import SwiftUI
import AVFoundation
import UIKit
import WebKit
import Network
import PencilKit
import UniformTypeIdentifiers
import PDFKit
import ImageIO
import CryptoKit

/// Stores the page-local PencilKit canvas dimensions used when a drawing was saved.
/// This lets annotations be mapped between single-page and two-page layouts and
/// records whether the saved coordinates are already relative to the actual page.
private struct AnnotationCanvasMetrics: Codable {
    let width: Double
    let height: Double
    /// True when the drawing is stored in the renderer's page-local coordinate space.
    let pageRectBased: Bool?
    /// Image annotations in Build 124 use the full iPad viewer viewport, not the
    /// current transformed image bounds. Nil identifies annotations from older builds.
    let viewportBased: Bool?

    var size: CGSize { CGSize(width: width, height: height) }

    init(_ size: CGSize, pageRectBased: Bool = false, viewportBased: Bool? = nil) {
        width = Double(size.width)
        height = Double(size.height)
        self.pageRectBased = pageRectBased
        self.viewportBased = viewportBased
    }
}

struct MixerVoiceControl: Identifiable, Codable, Equatable {
    var id: String
    var label: String
    var isMuted: Bool
    var isSolo: Bool
    var volumeDb: Double
    var staffNumber: Int?
    var voice: Int?
}

struct MixerInstrumentSection: Identifiable, Codable, Equatable {
    var id: String
    var name: String
    var voices: [MixerVoiceControl]
}

@MainActor
final class ViewerBridge: ObservableObject {
    @Published var pageDisplay = "Loading…"
    @Published var isReady = false
    @Published var errorMessage: String?
    @Published var controlsVisible = true
    @Published var tempoBpm: Double = 80
    @Published var originalTempoBpm: Double = 120
    @Published var isPlaying = false
    @Published var currentBar: Int = 1
    @Published var maximumBar: Int = 0
    @Published var currentPage: Int = 1
    @Published var pageCount: Int = 1
    @Published var pageTransitionID: Int = 0
    @Published var pageTransitionStartedRevision: Int = 0
    @Published var pageTransitionFromPage: Int = 1
    @Published var pageTransitionToPage: Int = 1
    @Published var pageTransitionDirection: Int = 1
    @Published var renderedPage: Int = 0
    @Published var renderedPageRevision: Int = 0
    /// Actual rendered SVG page rectangles reported by the MSCZ WebView.
    /// Coordinates are CSS viewport points and align with the native edge-to-edge overlay.
    @Published var scorePageRects: [Int: CGRect] = [:]
    /// Last valid SVG page rectangles retained only while a renderer layout is invalidated.
    /// They are used to save outgoing PencilKit drawings, never to position live canvases.
    var previousScorePageRects: [Int: CGRect] = [:]
    // Mixer data published by the JavaScript viewer after it builds the
    // current score's instrument and voice layout.
    @Published var mixerSections: [MixerInstrumentSection] = []
    @Published var isMixerLoading = false

    // Setlist navigation and score transposition callbacks are supplied by
    // the owning Setlist reader. Keeping them on the bridge lets both native
    // PDF/image paging and the MSCZ WebView report boundary events consistently.
    var onSetlistBoundary: ((Int) -> Void)?
    var onTranspositionChange: ((Int) -> Void)?
    var transpositionSemitones: Int = 0

    var tempoRange: ClosedRange<Double> {
        let base = max(1, originalTempoBpm)
        let minimum = max(1, (base * 0.5).rounded())
        let maximum = max(minimum, (base * 1.5).rounded())
        return minimum...maximum
    }

    weak var webView: WKWebView?

    func run(_ javascript: String) {
        // Native controls dispatch commands into the WebView. Some commands,
        // especially play()/toggleMetronome(), start asynchronous JavaScript
        // work and return Promises. Do not expose those return values to
        // evaluateJavaScript's native result bridge: the command is fire-and-
        // forget, and WebKit only needs a simple, supported completion value.
        let wrappedJavaScript = """
        (function () {
            try {
                \(javascript)
            } catch (error) {
                console.error("MSCZ Viewer native command failed:", error);
            }
            return null;
        })();
        """
        webView?.evaluateJavaScript(wrappedJavaScript) { _, error in
            if let error {
                print("MSCZ Viewer command failed: \(error.localizedDescription)")
            }
        }
    }
}

@MainActor
final class NativeDocumentMetronome: ObservableObject {
    @Published private(set) var isActive = false

    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private let audioFormat = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!
    private var timer: DispatchSourceTimer?
    private var bpm = 120

    init() {
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: audioFormat)
    }

    func setTempo(_ value: Int) {
        bpm = min(180, max(60, value))
        guard isActive else { return }
        scheduleTicks()
    }

    func toggle() {
        isActive ? stop() : start()
    }

    func stop() {
        timer?.setEventHandler {}
        timer?.cancel()
        timer = nil
        player.stop()
        if engine.isRunning { engine.stop() }
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        isActive = false
    }

    private func start() {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)
            if !engine.isRunning { try engine.start() }
            player.play()
            isActive = true
            scheduleTicks()
        } catch {
            print("Could not start document metronome: \(error.localizedDescription)")
            stop()
        }
    }

    private func scheduleTicks() {
        timer?.setEventHandler {}
        timer?.cancel()
        let interval = Double(60_000) / Double(max(1, bpm))
        let source = DispatchSource.makeTimerSource(queue: .main)
        source.schedule(deadline: .now(), repeating: .milliseconds(max(1, Int(interval.rounded()))), leeway: .milliseconds(2))
        source.setEventHandler { [weak self] in self?.playTick() }
        timer = source
        source.resume()
    }

    private func playTick() {
        let frameCount = AVAudioFrameCount(audioFormat.sampleRate * 0.045)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: audioFormat, frameCapacity: frameCount),
              let samples = buffer.floatChannelData?[0] else { return }
        buffer.frameLength = frameCount
        let sampleRate = audioFormat.sampleRate
        for index in 0..<Int(frameCount) {
            let progress = Double(index) / Double(max(1, Int(frameCount) - 1))
            let envelope = (1.0 - progress) * min(1.0, progress * 45.0)
            samples[index] = Float(sin(2.0 * .pi * 1_100.0 * Double(index) / sampleRate) * envelope * 0.22)
        }
        player.scheduleBuffer(buffer, completionHandler: nil)
    }
}

private struct ScoreViewerLoadErrorOverlay: View {
    let message: String
    let backButtonTitle: String
    let onBack: () -> Void

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.largeTitle)
                .foregroundStyle(.orange)
            Text("Unable to Load Score")
                .font(.headline)
            Text(message)
                .font(.callout)
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
            Button(backButtonTitle, action: onBack)
                .buttonStyle(.borderedProminent)
        }
        .padding(24)
        .frame(maxWidth: 420)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18))
        .padding(24)
    }
}

struct ScoreViewerScreen: View {
    @Environment(\.dismiss) private var dismiss
    let fileURL: URL
    var setlistNamespace: String? = nil
    /// Unique appearance of this score within the Setlist. Controls per-track keys and handwriting.
    var trackID: String? = nil
    /// Permanent Library-wide Score identity, shared by every appearance of the same source file.
    var libraryScoreID: String? = nil
    var initialPage: Int = 1 // Int.max means open at the final page of this score.
    var initialTranspositionSemitones: Int = 0
    /// Exact shared-annotation page for an Int.max (last-page) track entry.
    /// Nil means the renderer has not published a page count yet; avoid showing
    /// a possibly-wrong annotation until its pageRendered callback arrives.
    var sharedHandwritingInitialPage: Int? = nil
    /// Preloaded shared handwriting payloads are injected before the score view
    /// enters the Setlist transition, so the score and ink move as one surface.
    var sharedHandwritingPages: [Int: SetlistSharingService.SharedHandwritingPagePayload] = [:]
    var onTranspositionChanged: ((Int) -> Void)? = nil
    var onSetlistBoundary: ((Int) -> Void)? = nil
    var isSetlistScore: Bool { setlistNamespace != nil }
    private var renderCacheIdentity: String? {
        guard let setlistNamespace, let trackID else { return nil }
        return "setlist:\(setlistNamespace)|track:\(trackID)"
    }

    init(
        fileURL: URL,
        setlistNamespace: String? = nil,
        trackID: String? = nil,
        libraryScoreID: String? = nil,
        initialPage: Int = 1,
        initialTranspositionSemitones: Int = 0,
        sharedHandwritingInitialPage: Int? = nil,
        sharedHandwritingPages: [Int: SetlistSharingService.SharedHandwritingPagePayload] = [:],
        onTranspositionChanged: ((Int) -> Void)? = nil,
        onSetlistBoundary: ((Int) -> Void)? = nil
    ) {
        self.fileURL = fileURL
        self.setlistNamespace = setlistNamespace
        self.trackID = trackID
        self.libraryScoreID = libraryScoreID
        self.initialPage = initialPage
        self.initialTranspositionSemitones = initialTranspositionSemitones
        self.sharedHandwritingInitialPage = sharedHandwritingInitialPage
        self.sharedHandwritingPages = sharedHandwritingPages
        self.onTranspositionChanged = onTranspositionChanged
        _preparedSharedHandwritingPages = State(initialValue: sharedHandwritingPages)
        self.onSetlistBoundary = onSetlistBoundary
        let requestedPage = initialPage == Int.max ? sharedHandwritingInitialPage : max(1, initialPage)
        let initialPayload = requestedPage.flatMap { sharedHandwritingPages[$0] }
        let initialDrawing = initialPayload?.drawingData.flatMap { try? PKDrawing(data: $0) }
            ?? initialPayload?.portableDrawingData.flatMap {
                SetlistSharingService.makePKDrawing(fromPortableData: $0, canvasSize: UIScreen.main.bounds.size)
            } ?? PKDrawing()
        _sharedAnnotationDrawing = State(initialValue: initialDrawing)
        let initialBackground = initialDrawing.strokes.isEmpty ? initialPayload?.pngData : initialPayload?.backgroundPNGData
        _sharedAnnotationImage = State(initialValue: initialBackground.flatMap { UIImage(data: $0) })
        _sharedAnnotationDisplayReady = State(initialValue: !initialDrawing.strokes.isEmpty || initialBackground != nil)
    }

    @StateObject private var bridge = ViewerBridge()
    @StateObject private var nativeMetronome = NativeDocumentMetronome()
    @State private var showBarPopover = false
    @State private var showTempoPopover = false
    @State private var showMixer = false
    @State private var barInput = "1"
    @FocusState private var isBarInputFocused: Bool
    @State private var annotationDrawing = PKDrawing()
    @State private var sharedAnnotationDrawing = PKDrawing()
    @State private var secondaryAnnotationPage: Int?
    @State private var secondaryAnnotationNeedsPDFMapping = false
    @State private var secondaryAnnotationDrawing = PKDrawing()
    @State private var secondarySharedAnnotationDrawing = PKDrawing()
    @State private var secondarySharedAnnotationImage: UIImage?
    @State private var secondarySharedAnnotationDisplayReady = false
    @State private var outgoingSecondarySharedAnnotationDrawing = PKDrawing()
    @State private var outgoingSecondarySharedAnnotationImage: UIImage?
    @State private var secondaryMyNotesUndoManager: UndoManager?
    @State private var secondarySharedNotesUndoManager: UndoManager?
    @State private var secondaryMyNotesCanUndo = false
    @State private var secondaryMyNotesCanRedo = false
    @State private var secondarySharedNotesCanUndo = false
    @State private var secondarySharedNotesCanRedo = false
    @State private var activeAnnotationCanvasSide = 0
    @State private var viewerSize: CGSize = .zero
    @State private var annotationCanvasSizeInUse: CGSize = .zero
    /// Tracks the coordinate space of each live in-memory drawing independently
    /// from persisted metrics, which may describe an older layout.
    @State private var activeAnnotationCanvasSizes: [Int: CGSize] = [:]
    /// Actual PDF crop-box rectangles in the same view coordinate space as the
    /// full-screen PencilKit overlay. Page-local canvases must use these frames.
    @State private var annotationPageRects: [Int: CGRect] = [:]
    @State private var annotationPageSizes: [Int: CGSize] = [:]
    @State private var annotationCanvasIsPageRectBased = false
    @State private var myNotesUndoManager: UndoManager?
    @State private var sharedNotesUndoManager: UndoManager?
    @State private var myNotesCanUndo = false
    @State private var myNotesCanRedo = false
    @State private var sharedNotesCanUndo = false
    @State private var sharedNotesCanRedo = false
    @State private var preparedSharedHandwritingPages: [Int: SetlistSharingService.SharedHandwritingPagePayload] = [:]
    @State private var sharedAnnotationImage: UIImage?
    @State private var sharedAnnotationDisplayReady = false
    @State private var outgoingSharedAnnotationDrawing = PKDrawing()
    @State private var outgoingSharedAnnotationImage: UIImage?
    @State private var sharedPageTransitionIsActive = false
    @State private var sharedPageTransitionHasStarted = false
    @State private var sharedPageTransitionDirection = 1
    @State private var sharedPageTransitionDuration: Double = 0.30
    @State private var sharedPageTransitionTargetPage: Int?
    @State private var annotationEraseTarget: AnnotationEraseTarget = .myNotes
    @State private var annotationDrawings: [Int: PKDrawing] = [:]
    @State private var annotationPage = 1
    @State private var showingSavedAlert = false
    @State private var annotationSaveAlertTitle = "Could Not Save Handwriting"
    @State private var annotationSaveAlertMessage = "The handwriting could not be saved. Please check the app's available storage and try again."
    @State private var showHandwritingSavedToast = false
    @State private var handwritingSavedToastTask: DispatchWorkItem?
    @State private var annotationPageLoaded = false
    @State private var annotationPageDisplayReady = false
    @State private var showEraserOptions = false
    @State private var showingDeleteSharedNotesConfirmation = false
    @State private var eraserTapArmed = false
    @State private var annotationTool: AnnotationTool = .pen
    @State private var penTapArmed = false
    @State private var showPenThicknessOptions = false
    @AppStorage("MeloScore.PenThicknessMillimeters") private var penThicknessMillimeters = 0.7
    @AppStorage("MeloScore.BluetoothPageTurnerEnabled") private var bluetoothPageTurnerEnabled = false
    @State private var bluetoothPageTurnRequestID = 0
    @State private var bluetoothPageTurnDirection = 1
    // Pen and Highlighter keep independent colour selections.
    // Pen uses the editable 16-colour palette; Highlighter uses Build 77's four fixed choices.
    @State private var penColorIndex = 0
    @State private var penQuickColorPaletteIndices = AnnotationPalette.defaultQuickColorIndices
    @State private var highlighterColorIndex = 0
    @State private var showPenColourOptions = false
    @State private var eraserWidth: Double = 24
    @State private var eraserMode: AnnotationEraserMode = .wholeStroke
    @State private var isAnnotationMenuExpanded = false
    @State private var isDrawingEnabled = false
    @State private var isImageAdjustmentExpanded = false
    @State private var imageRotationDegrees: Double = 0
    @State private var imageBrightness: Double = 0
    @State private var imageContrast: Double = 0
    @State private var imageZoomScale: Double = 1
    @State private var imagePanX: Double = 0
    @State private var imagePanY: Double = 0
    @State private var imageAdjustmentSettingsLoaded = false
    /// Actual displayed image bounds reported by the image WKWebView.
    /// Only its horizontal extent is used for handwriting alignment; the existing
    /// full-height canvas is retained because Picture Viewer vertical alignment is correct.
    @State private var imageContentRect: CGRect?
    @State private var imageAdjustmentSaveError: String?

    private var isVisualDocument: Bool {
        ["pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"].contains(fileURL.pathExtension.lowercased())
    }

    private var isAdjustableImageDocument: Bool {
        ["png", "jpg", "jpeg", "gif", "heic"].contains(fileURL.pathExtension.lowercased())
    }

    private var isPagedDocument: Bool {
        // Always use PDFKit for PDFs. This avoids inconsistent WebView scrolling
        // when a newly imported PDF has two pages or PDFKit's page count is not
        // available during the first SwiftUI body evaluation.
        let ext = fileURL.pathExtension.lowercased()
        if ext == "pdf" { return true }
        if ext == "tif" || ext == "tiff" { return true }
        return false
    }

    private var usesLandscapeSpread: Bool {
        viewerSize.width > viewerSize.height && bridge.pageCount > 1 && (isPagedDocument || !isVisualDocument)
    }

    private func handleBluetoothPageTurn(direction: Int) {
        guard bluetoothPageTurnerEnabled, !isDrawingEnabled, !showMixer else { return }
        let normalizedDirection = direction >= 0 ? 1 : -1

        if isPagedDocument {
            bluetoothPageTurnDirection = normalizedDirection
            bluetoothPageTurnRequestID += 1
        } else if isVisualDocument {
            // Standalone images have no internal page stack. In a Setlist, the
            // same pedal can still move to the adjacent score.
            onSetlistBoundary?(normalizedDirection)
        } else {
            guard bridge.isReady else { return }
            let pageStep = usesLandscapeSpread ? 2 : 1
            let targetPage = bridge.currentPage + normalizedDirection * pageStep
            if targetPage >= 1 && targetPage <= max(1, bridge.pageCount) {
                bridge.run("window.nativeViewer?.goToPage(\(targetPage));")
            } else {
                onSetlistBoundary?(normalizedDirection)
            }
        }
    }

    var body: some View {
        ZStack {
            Group {
                if isPagedDocument {
                    PagedDocumentView(
                        fileURL: fileURL,
                        initialPage: initialPage,
                        pageTurnRequestID: bluetoothPageTurnRequestID,
                        pageTurnDirection: bluetoothPageTurnDirection,
                        onSetlistBoundary: onSetlistBoundary,
                        onPageWillChange: {
                            prepareAnnotationPageTransition()
                        },
                        onPageTransitionTarget: { page, direction in
                            prepareSharedPageTransition(to: page, direction: direction, duration: 0.35)
                        },
                        onPageTransitionStarted: {
                            startSharedPageTransition()
                        },
                        onPageRendered: { page, pageEnd, count in
                            bridge.currentPage = page
                            bridge.pageCount = count
                            bridge.pageDisplay = pageEnd > page ? "Pages \(page)–\(pageEnd) / \(count)" : "Page \(page) / \(count)"
                            bridge.renderedPage = page
                            bridge.renderedPageRevision += 1
                        },
                        onPageLayoutChanged: { rects, pageSizes in
                            updatePDFAnnotationPageLayout(rects: rects, pageSizes: pageSizes)
                        }
                    )
                } else if isVisualDocument {
                    DocumentWebView(
                        fileURL: fileURL,
                        rotationDegrees: $imageRotationDegrees,
                        brightness: $imageBrightness,
                        contrast: $imageContrast,
                        zoomScale: $imageZoomScale,
                        panX: $imagePanX,
                        panY: $imagePanY,
                        allowsImageGestures: false,
                        initialSettingsLoaded: imageAdjustmentSettingsLoaded,
                        onImageRectChanged: { imageContentRect = $0 }
                    )
                } else {
                    ScoreWebView(
                        fileURL: fileURL,
                        bridge: bridge,
                        cacheIdentity: renderCacheIdentity,
                        initialTranspositionSemitones: initialTranspositionSemitones,
                        initialPage: initialPage,
                        isSetlistScore: isSetlistScore
                    )
                }
            }
            // Match Build 44: keep the reader's surrounding controls in the
            // system safe area while the document itself extends edge-to-edge.
            .ignoresSafeArea()
            .simultaneousGesture(TapGesture().onEnded {
                // Taps on the document must not toggle reader controls while the
                // handwriting canvas is active; drawing mode is a focused workspace.
                if isVisualDocument && !isDrawingEnabled {
                    withAnimation(.easeInOut(duration: 0.2)) { bridge.controlsVisible.toggle() }
                }
            })
            .simultaneousGesture(
                DragGesture(minimumDistance: 52, coordinateSpace: .local).onEnded { value in
                    guard isVisualDocument, !isPagedDocument, !isDrawingEnabled, onSetlistBoundary != nil,
                          abs(value.translation.width) >= 52,
                          abs(value.translation.width) > abs(value.translation.height) * 1.25 else { return }
                    onSetlistBoundary?(value.translation.width < 0 ? 1 : -1)
                }
            )

            BluetoothPageTurnerKeyCapture(
                isEnabled: bluetoothPageTurnerEnabled && !isDrawingEnabled && !showMixer,
                onNextPage: { handleBluetoothPageTurn(direction: 1) },
                onPreviousPage: { handleBluetoothPageTurn(direction: -1) }
            )
            .frame(width: 1, height: 1)
            .opacity(0.01)
            .allowsHitTesting(false)
            .accessibilityHidden(true)

            Group {
                GeometryReader { geometry in
                    let spread = usesLandscapeSpread
                    let pageWidth = spread ? geometry.size.width / 2 : geometry.size.width
                    ZStack {
                        if sharedPageTransitionIsActive {
                            HStack(spacing: 0) {
                                sharedAnnotationLayer(
                                    drawing: $outgoingSharedAnnotationDrawing,
                                    image: outgoingSharedAnnotationImage,
                                    allowsEditing: false
                                )
                                .frame(width: pageWidth, height: geometry.size.height)
                                if spread {
                                    sharedAnnotationLayer(
                                        drawing: $outgoingSecondarySharedAnnotationDrawing,
                                        image: outgoingSecondarySharedAnnotationImage,
                                        allowsEditing: false
                                    )
                                    .frame(width: pageWidth, height: geometry.size.height)
                                }
                            }
                            .frame(width: geometry.size.width, height: geometry.size.height, alignment: .leading)
                            .offset(x: sharedPageTransitionHasStarted ? CGFloat(-sharedPageTransitionDirection) * geometry.size.width : 0)
                        }

                        if !sharedPageTransitionIsActive,
                           let primaryRect = annotationOverlayFrame(for: annotationPage, viewportSize: geometry.size) {
                            // Align handwriting to the renderer's actual page bounds:
                            // PDF crop box, MSCZ SVG box, or Picture image width.
                            ZStack(alignment: .topLeading) {
                                sharedAnnotationLayer(
                                    drawing: $sharedAnnotationDrawing,
                                    image: sharedAnnotationImage,
                                    allowsEditing: true,
                                    undoManager: $sharedNotesUndoManager,
                                    canUndo: $sharedNotesCanUndo,
                                    canRedo: $sharedNotesCanRedo,
                                    pageReady: sharedAnnotationDisplayReady,
                                    onInteraction: { activeAnnotationCanvasSide = 0 }
                                )
                                .id(annotationCanvasIdentity(for: annotationPage, rect: primaryRect, layer: "shared"))
                                .frame(width: primaryRect.width, height: primaryRect.height)
                                .position(x: primaryRect.midX, y: primaryRect.midY)

                                if spread, let secondPage = secondaryAnnotationPage,
                                   let secondRect = annotationOverlayFrame(for: secondPage, viewportSize: geometry.size) {
                                    sharedAnnotationLayer(
                                        drawing: $secondarySharedAnnotationDrawing,
                                        image: secondarySharedAnnotationImage,
                                        allowsEditing: true,
                                        undoManager: $secondarySharedNotesUndoManager,
                                        canUndo: $secondarySharedNotesCanUndo,
                                        canRedo: $secondarySharedNotesCanRedo,
                                        pageReady: secondarySharedAnnotationDisplayReady,
                                        onInteraction: { activeAnnotationCanvasSide = 1 }
                                    )
                                    .id(annotationCanvasIdentity(for: secondPage, rect: secondRect, layer: "shared"))
                                    .frame(width: secondRect.width, height: secondRect.height)
                                    .position(x: secondRect.midX, y: secondRect.midY)
                                }
                            }
                            .frame(width: geometry.size.width, height: geometry.size.height, alignment: .topLeading)
                        } else {
                            HStack(spacing: 0) {
                                sharedAnnotationLayer(
                                    drawing: $sharedAnnotationDrawing,
                                    image: sharedAnnotationImage,
                                    allowsEditing: !sharedPageTransitionIsActive,
                                    undoManager: $sharedNotesUndoManager,
                                    canUndo: $sharedNotesCanUndo,
                                    canRedo: $sharedNotesCanRedo,
                                    pageReady: sharedAnnotationDisplayReady,
                                    onInteraction: { activeAnnotationCanvasSide = 0 }
                                )
                                .frame(width: pageWidth, height: geometry.size.height)
                                if spread {
                                    if secondaryAnnotationPage != nil {
                                        sharedAnnotationLayer(
                                            drawing: $secondarySharedAnnotationDrawing,
                                            image: secondarySharedAnnotationImage,
                                            allowsEditing: !sharedPageTransitionIsActive,
                                            undoManager: $secondarySharedNotesUndoManager,
                                            canUndo: $secondarySharedNotesCanUndo,
                                            canRedo: $secondarySharedNotesCanRedo,
                                            pageReady: secondarySharedAnnotationDisplayReady,
                                            onInteraction: { activeAnnotationCanvasSide = 1 }
                                        )
                                        .frame(width: pageWidth, height: geometry.size.height)
                                    } else {
                                        Color.clear.frame(width: pageWidth, height: geometry.size.height)
                                    }
                                }
                            }
                            .frame(width: geometry.size.width, height: geometry.size.height, alignment: .leading)
                            .offset(x: sharedPageTransitionIsActive && !sharedPageTransitionHasStarted
                                    ? CGFloat(sharedPageTransitionDirection) * geometry.size.width : 0)
                        }
                    }
                    .frame(width: geometry.size.width, height: geometry.size.height, alignment: .topLeading)
                    .clipped()
                    .onAppear {
                        // PDF continues to use its existing PDFKit crop-box path.
                        // MSCZ and Picture wait for their renderer to publish the
                        // actual displayed page/image bounds before loading annotations.
                        if isPagedDocument {
                            let nextCanvasSize = annotationCanvasSize(for: geometry.size)
                            if annotationCanvasSizeInUse.width == 0 || annotationCanvasSizeInUse.height == 0 {
                                annotationCanvasSizeInUse = nextCanvasSize
                                annotationCanvasIsPageRectBased = false
                            }
                        }
                        viewerSize = geometry.size
                        refreshSecondaryAnnotationPage()
                    }
                    .onChange(of: geometry.size) { _, newSize in
                        viewerSize = newSize
                        // Do not remap MSCZ/Picture notes to a generic half-screen
                        // rectangle. Their renderer-measured bounds callbacks below
                        // are the only source of horizontal page geometry.
                        if isVisualDocument, let imageContentRect {
                            updatePictureAnnotationPageLayout(oldRect: imageContentRect, newRect: imageContentRect)
                        }
                        refreshSecondaryAnnotationPage()
                    }
                    .onChange(of: bridge.scorePageRects) { oldRects, newRects in
                        updateMSCZAnnotationPageLayout(oldRects: oldRects, newRects: newRects)
                    }
                    .onChange(of: imageContentRect) { oldRect, newRect in
                        updatePictureAnnotationPageLayout(oldRect: oldRect, newRect: newRect)
                    }
                    .onChange(of: bridge.pageCount) { _, _ in
                        refreshSecondaryAnnotationPage()
                    }
                }
                .animation(
                    .timingCurve(0, 0, 0.58, 1, duration: sharedPageTransitionDuration),
                    value: sharedPageTransitionHasStarted
                )
                .opacity(
                    sharedPageTransitionIsActive
                        ? (sharedAnnotationDisplayReady || secondarySharedAnnotationDisplayReady || !outgoingSharedAnnotationDrawing.strokes.isEmpty || outgoingSharedAnnotationImage != nil || !outgoingSecondarySharedAnnotationDrawing.strokes.isEmpty || outgoingSecondarySharedAnnotationImage != nil ? 1 : 0)
                        : ((sharedAnnotationDisplayReady || secondarySharedAnnotationDisplayReady || (isDrawingEnabled && annotationEraseTarget == .sharedNotes))
                           && (initialPage != Int.max || sharedHandwritingInitialPage != nil || annotationPageDisplayReady) ? 1 : 0)
                )
                .ignoresSafeArea()

                GeometryReader { geometry in
                    let spread = usesLandscapeSpread
                    let pageWidth = spread ? geometry.size.width / 2 : geometry.size.width
                    if let primaryRect = annotationOverlayFrame(for: annotationPage, viewportSize: geometry.size) {
                        // Each renderer-backed page gets its own PencilKit canvas
                        // positioned on the exact visible page/image rectangle.
                        ZStack(alignment: .topLeading) {
                            PencilAnnotationCanvas(
                                drawing: $annotationDrawing,
                                tool: annotationTool,
                                color: currentAnnotationColor,
                                penThicknessMillimeters: penThicknessMillimeters,
                                eraserWidth: eraserWidth,
                                eraserMode: eraserMode,
                                undoManager: $myNotesUndoManager,
                                canUndo: $myNotesCanUndo,
                                canRedo: $myNotesCanRedo,
                                reportsUndoState: true,
                                onDrawingInteraction: { activeAnnotationCanvasSide = 0 }
                            )
                            .id(annotationCanvasIdentity(for: annotationPage, rect: primaryRect, layer: "personal"))
                            .frame(width: primaryRect.width, height: primaryRect.height)
                            .position(x: primaryRect.midX, y: primaryRect.midY)

                            if spread, let secondPage = secondaryAnnotationPage,
                               let secondRect = annotationOverlayFrame(for: secondPage, viewportSize: geometry.size) {
                                PencilAnnotationCanvas(
                                    drawing: $secondaryAnnotationDrawing,
                                    tool: annotationTool,
                                    color: currentAnnotationColor,
                                    penThicknessMillimeters: penThicknessMillimeters,
                                    eraserWidth: eraserWidth,
                                    eraserMode: eraserMode,
                                    undoManager: $secondaryMyNotesUndoManager,
                                    canUndo: $secondaryMyNotesCanUndo,
                                    canRedo: $secondaryMyNotesCanRedo,
                                    reportsUndoState: true,
                                    onDrawingInteraction: { activeAnnotationCanvasSide = 1 }
                                )
                                .id(annotationCanvasIdentity(for: secondPage, rect: secondRect, layer: "personal"))
                                .frame(width: secondRect.width, height: secondRect.height)
                                .position(x: secondRect.midX, y: secondRect.midY)
                            }
                        }
                        .frame(width: geometry.size.width, height: geometry.size.height, alignment: .topLeading)
                    } else {
                        HStack(spacing: 0) {
                            PencilAnnotationCanvas(
                                drawing: $annotationDrawing,
                                tool: annotationTool,
                                color: currentAnnotationColor,
                                penThicknessMillimeters: penThicknessMillimeters,
                                eraserWidth: eraserWidth,
                                eraserMode: eraserMode,
                                undoManager: $myNotesUndoManager,
                                canUndo: $myNotesCanUndo,
                                canRedo: $myNotesCanRedo,
                                reportsUndoState: true,
                                onDrawingInteraction: { activeAnnotationCanvasSide = 0 }
                            )
                            .frame(width: pageWidth, height: geometry.size.height)
                            if spread {
                                if secondaryAnnotationPage != nil {
                                    PencilAnnotationCanvas(
                                        drawing: $secondaryAnnotationDrawing,
                                        tool: annotationTool,
                                        color: currentAnnotationColor,
                                        penThicknessMillimeters: penThicknessMillimeters,
                                        eraserWidth: eraserWidth,
                                        eraserMode: eraserMode,
                                        undoManager: $secondaryMyNotesUndoManager,
                                        canUndo: $secondaryMyNotesCanUndo,
                                        canRedo: $secondaryMyNotesCanRedo,
                                        reportsUndoState: true,
                                        onDrawingInteraction: { activeAnnotationCanvasSide = 1 }
                                    )
                                    .frame(width: pageWidth, height: geometry.size.height)
                                } else {
                                    Color.clear.frame(width: pageWidth, height: geometry.size.height)
                                }
                            }
                        }
                        .frame(width: geometry.size.width, height: geometry.size.height, alignment: .leading)
                    }
                }
                .opacity(annotationPageDisplayReady ? 1 : 0)
                .allowsHitTesting(isDrawingEnabled && annotationEraseTarget == .myNotes && bridge.controlsVisible && annotationPageDisplayReady)
                .ignoresSafeArea()

                annotationControls
                    // The handwriting toolbar is the only control surface kept
                    // visible while writing, even if the normal reader controls
                    // were previously hidden by a document tap.
                    .opacity((bridge.controlsVisible || isDrawingEnabled) ? 1 : 0)
                    .allowsHitTesting(bridge.controlsVisible || isDrawingEnabled)
            }

            if isAdjustableImageDocument {
                VStack {
                    Spacer()
                    Button(action: openImageAdjustmentWorkspace) {
                        Image(systemName: "slider.horizontal.3")
                            .font(.system(size: 21, weight: .semibold))
                            .foregroundStyle(Color.black)
                            .frame(width: 52, height: 52)
                            .background(Color.white, in: Circle())
                            .overlay(Circle().stroke(Color.primary.opacity(0.45), lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Adjust image")
                    .padding(.bottom, 24)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .opacity(bridge.controlsVisible && !isDrawingEnabled ? 1 : 0)
                .allowsHitTesting(bridge.controlsVisible && !isDrawingEnabled)
                .accessibilityHidden(isDrawingEnabled || !bridge.controlsVisible)
            }

            VStack {
                HStack(spacing: 12) {
                    Button {
                        dismiss()
                    } label: {
                        Label(setlistNamespace == nil ? "MeloScore" : "Setlist", systemImage: "chevron.left")
                            .font(.body.weight(.semibold))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 9)
                    }
                    .buttonStyle(.plain)
                    .background(.regularMaterial, in: Capsule())
                    .overlay(Capsule().strokeBorder(.primary.opacity(0.08), lineWidth: 1))
                    .shadow(color: .black.opacity(0.08), radius: 8, y: 3)
                    .accessibilityLabel(setlistNamespace == nil ? "Back to MeloScore" : "Back to Setlist Browser")

                    Spacer()

                    if !isVisualDocument || isPagedDocument {
                        Text(bridge.pageDisplay)
                            .font(.subheadline.weight(.medium))
                            .monospacedDigit()
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(.regularMaterial, in: Capsule())
                            .overlay(Capsule().strokeBorder(.primary.opacity(0.08), lineWidth: 1))
                    }
                }

                Spacer()

                HStack {
                    Spacer()
                    VStack(spacing: 11) {
                        VStack(spacing: 11) {
                            viewerIconButton(symbol: "♯", accessibility: "Transpose up", enabled: !isVisualDocument) {
                                bridge.run("window.nativeViewer?.transposeUp();")
                            }
                            viewerIconButton(symbol: "♮", accessibility: "Reset transposition", enabled: !isVisualDocument) {
                                bridge.run("window.nativeViewer?.resetTransposition();")
                            }
                            viewerIconButton(symbol: "♭", accessibility: "Transpose down", enabled: !isVisualDocument) {
                                bridge.run("window.nativeViewer?.transposeDown();")
                            }
                        }

                        Rectangle()
                            .fill(Color.primary.opacity(0.28))
                            .frame(width: 42, height: 1)

                        VStack(spacing: 11) {
                            viewerIconButton(
                                systemName: "metronome",
                                accessibility: "Metronome",
                                isSelected: isVisualDocument && nativeMetronome.isActive
                            ) {
                                if isVisualDocument {
                                    nativeMetronome.toggle()
                                } else {
                                    bridge.run("window.nativeViewer?.toggleMetronome();")
                                }
                            }
                            viewerIconButton(systemName: "speedometer", accessibility: "Tempo") {
                                showTempoPopover = true
                            }
                            .popover(isPresented: $showTempoPopover, arrowEdge: .trailing) {
                                tempoPopover
                                    .presentationCompactAdaptation(.popover)
                            }
                        }

                        Rectangle()
                            .fill(Color.primary.opacity(0.28))
                            .frame(width: 42, height: 1)

                        VStack(spacing: 11) {
                            viewerIconButton(
                                systemName: "slider.horizontal.3",
                                accessibility: "Mixer",
                                enabled: !isVisualDocument && bridge.isReady
                            ) {
                                bridge.isMixerLoading = true
                                bridge.mixerSections = []
                                showMixer = true
                                bridge.run("window.nativeViewer?.publishMixerLayout();")
                            }
                            viewerIconButton(
                                systemName: bridge.isPlaying ? "pause.fill" : "play.fill",
                                accessibility: bridge.isPlaying ? "Pause playback" : "Start playback",
                                enabled: !isVisualDocument
                            ) {
                                bridge.run("window.nativeViewer?.play();")
                            }
                            viewerIconButton(systemName: "number", accessibility: "Go to bar", enabled: !isVisualDocument) {
                                barInput = String(bridge.currentBar)
                                showBarPopover = true
                            }
                            .popover(isPresented: $showBarPopover, arrowEdge: .trailing) {
                                goToBarPopover
                                    .presentationCompactAdaptation(.popover)
                            }
                            viewerIconButton(systemName: "stop.fill", accessibility: "Stop", enabled: !isVisualDocument) {
                                bridge.run("window.nativeViewer?.stop();")
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 22)
            .padding(.top, 12)
            .padding(.bottom, 24)
            .opacity(bridge.controlsVisible && !isDrawingEnabled ? 1 : 0)
            .allowsHitTesting(bridge.controlsVisible && !isDrawingEnabled)
            .accessibilityHidden(isDrawingEnabled || !bridge.controlsVisible)
            .animation(.easeInOut(duration: 0.2), value: bridge.controlsVisible)
            .animation(.easeInOut(duration: 0.2), value: isDrawingEnabled)

            if !isVisualDocument && !bridge.isReady && bridge.errorMessage == nil {
                ProgressView("Loading score…")
                    .padding(18)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14))
                    .allowsHitTesting(false)
            }

            if !isVisualDocument, let error = bridge.errorMessage {
                ScoreViewerLoadErrorOverlay(
                    message: error,
                    backButtonTitle: setlistNamespace == nil ? "Back to MeloScore" : "Back to Setlist Browser",
                    onBack: { dismiss() }
                )
            }

            if isAdjustableImageDocument && isImageAdjustmentExpanded {
                imageAdjustmentWorkspace
                    .transition(.opacity)
                    .zIndex(20)
            }
        }
        .background(Color(uiColor: .systemBackground))
        .sheet(isPresented: $showMixer) {
            MixerModalView(
                bridge: bridge,
                sections: $bridge.mixerSections,
                isLoading: bridge.isMixerLoading,
                onRowChanged: { row, fadeSeconds in
                    let encodedID = Self.javascriptStringForMixer(row.id)
                    let script = "window.nativeViewer?.setMixerRowState(\(encodedID), {isMuted:\(row.isMuted), isSolo:\(row.isSolo), volumeDb:\(row.volumeDb)}, \(fadeSeconds));"
                    bridge.run(script)
                },
                onAllOnOff: { isOn in
                    bridge.run("window.nativeViewer?.setMixerAllOnOff(\(isOn ? "true" : "false"));")
                },
                onClose: { showMixer = false }
            )
            .presentationDetents([.large])
            .presentationDragIndicator(.hidden)
            .presentationCornerRadius(22)
        }
        .alert(annotationSaveAlertTitle, isPresented: $showingSavedAlert) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(annotationSaveAlertMessage)
        }
        .alert("Could Not Save Image Adjustments", isPresented: Binding(
            get: { imageAdjustmentSaveError != nil },
            set: { if !$0 { imageAdjustmentSaveError = nil } }
        )) {
            Button("OK", role: .cancel) { imageAdjustmentSaveError = nil }
        } message: {
            Text(imageAdjustmentSaveError ?? "Please try again.")
        }
        .onAppear {
            bridge.onSetlistBoundary = onSetlistBoundary
            bridge.onTranspositionChange = onTranspositionChanged
            loadImageAdjustmentSettings()
            imageAdjustmentSettingsLoaded = true
            if !isVisualDocument, initialPage != Int.max, bridge.renderedPage > 0, !annotationPageLoaded {
                activateAnnotationPage(bridge.renderedPage)
            }
            if isVisualDocument {
                bridge.originalTempoBpm = 120
                bridge.tempoBpm = 120
                nativeMetronome.setTempo(120)
            }
        }
        .onChange(of: imageAdjustmentSettingsIdentity) { _, _ in
            // A reused SwiftUI reader can move to another Setlist track without
            // receiving a new onAppear. Reload the settings for that score identity.
            imageAdjustmentSettingsLoaded = false
            resetAllImageAdjustments()
            loadImageAdjustmentSettings()
            imageAdjustmentSettingsLoaded = true
        }
        .onChange(of: bridge.pageTransitionID) { _, _ in
            prepareAnnotationPageTransition()
            prepareSharedPageTransition(
                to: bridge.pageTransitionToPage,
                direction: bridge.pageTransitionDirection,
                duration: 0.30
            )
        }
        .onChange(of: bridge.pageTransitionStartedRevision) { _, _ in
            startSharedPageTransition()
        }
        .onChange(of: bridge.renderedPageRevision) { _, _ in
            activateAnnotationPage(bridge.renderedPage)
        }
        .onChange(of: bridge.pageCount) { _, _ in
            refreshSecondaryAnnotationPage()
        }
        .onChange(of: annotationPage) { _, _ in
            // Keep undo/redo page-scoped, even when two pages happen to contain
            // identical drawing data and SwiftUI therefore doesn't replace a canvas.
            myNotesUndoManager?.removeAllActions()
            sharedNotesUndoManager?.removeAllActions()
            secondaryMyNotesUndoManager?.removeAllActions()
            secondarySharedNotesUndoManager?.removeAllActions()
            activeAnnotationCanvasSide = 0
            myNotesCanUndo = false
            myNotesCanRedo = false
            sharedNotesCanUndo = false
            sharedNotesCanRedo = false
            secondaryMyNotesCanUndo = false
            secondaryMyNotesCanRedo = false
            secondarySharedNotesCanUndo = false
            secondarySharedNotesCanRedo = false
        }
        .onDisappear {
            nativeMetronome.stop()
            if setlistNamespace != nil && fileURL.pathExtension.lowercased() == "mscz" {
                bridge.run("window.nativeViewer?.stop(); window.nativeViewer?.stopMetronome();")
            }
            if bridge.isReady {
                onTranspositionChanged?(bridge.transpositionSemitones)
            }
            bridge.onSetlistBoundary = nil
            bridge.onTranspositionChange = nil
            handwritingSavedToastTask?.cancel()
            if annotationPageLoaded {
                _ = persistDrawing(annotationDrawing, for: annotationPage)
                if annotationEraseTarget == .sharedNotes || !sharedAnnotationDrawing.strokes.isEmpty {
                    _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage)
                }
                if let page = secondaryAnnotationPage {
                    _ = persistDrawing(secondaryAnnotationDrawing, for: page)
                    if annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
                        _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: page)
                    }
                }
            }
        }
        .preferredColorScheme(.light)
        .statusBarHidden(false)
        .onChange(of: bridge.currentBar) { _, newBar in
            // Keep the bar field in sync with playback, but never overwrite text
            // while the user is actively editing the field.
            guard !isBarInputFocused else { return }
            barInput = String(newBar)
        }
        .onChange(of: annotationEraseTarget) { oldValue, newValue in
            handleAnnotationEraseTargetChange(from: oldValue, to: newValue)
        }
        .onChange(of: isBarInputFocused) { _, isFocused in
            // If playback advanced while the user was editing, refresh the field
            // with the latest bar once editing ends.
            if !isFocused {
                barInput = String(bridge.currentBar)
            }
        }
    }

    private func handleAnnotationEraseTargetChange(
        from oldTarget: AnnotationEraseTarget,
        to newTarget: AnnotationEraseTarget
    ) {
        guard oldTarget != newTarget, annotationPageLoaded else { return }

        switch oldTarget {
        case .myNotes:
            _ = persistDrawing(annotationDrawing, for: annotationPage)
            if let page = secondaryAnnotationPage {
                _ = persistDrawing(secondaryAnnotationDrawing, for: page)
            }
        case .sharedNotes:
            _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage)
            if let page = secondaryAnnotationPage {
                _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: page)
            }
        }
    }

    private static func javascriptStringForMixer(_ value: String) -> String {
        let data = try! JSONSerialization.data(withJSONObject: [value], options: [])
        let encoded = String(data: data, encoding: .utf8) ?? "[\"\"]"
        return String(encoded.dropFirst().dropLast())
    }

    private func viewerIconButton(
        symbol: String,
        accessibility: String,
        enabled: Bool = true,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Text(symbol)
                .font(.system(size: 23, weight: .medium, design: .rounded))
                .foregroundStyle(enabled ? Color.primary : Color.gray.opacity(0.38))
                .frame(width: 44, height: 44)
                .contentShape(Circle())
                .background(Color.white, in: Circle())
                .overlay(Circle().stroke(Color.primary.opacity(enabled ? 0.8 : 0.22), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityLabel(accessibility)
    }

    private func viewerIconButton(
        systemName: String,
        accessibility: String,
        enabled: Bool = true,
        isSelected: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: 18, weight: .medium))
                .foregroundStyle(isSelected ? Color.accentColor : (enabled ? Color.primary : Color.gray.opacity(0.38)))
                .frame(width: 44, height: 44)
                .contentShape(Circle())
                .background(Color.white, in: Circle())
                .overlay(Circle().stroke(Color.primary.opacity(enabled ? 0.8 : 0.22), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityLabel(accessibility)
    }

    private var currentAnnotationColor: Color {
        if annotationTool == .highlighter {
            return AnnotationPalette.highlighterColors[highlighterColorIndex]
        }
        return AnnotationPalette.colours[penQuickColorPaletteIndices[penColorIndex]]
    }

    private var activeAnnotationCanUndo: Bool {
        if activeAnnotationCanvasSide == 1 {
            return annotationEraseTarget == .sharedNotes ? secondarySharedNotesCanUndo : secondaryMyNotesCanUndo
        }
        return annotationEraseTarget == .sharedNotes ? sharedNotesCanUndo : myNotesCanUndo
    }

    private var activeAnnotationCanRedo: Bool {
        if activeAnnotationCanvasSide == 1 {
            return annotationEraseTarget == .sharedNotes ? secondarySharedNotesCanRedo : secondaryMyNotesCanRedo
        }
        return annotationEraseTarget == .sharedNotes ? sharedNotesCanRedo : myNotesCanRedo
    }

    private var activeAnnotationUndoManager: UndoManager? {
        if activeAnnotationCanvasSide == 1 {
            return annotationEraseTarget == .sharedNotes ? secondarySharedNotesUndoManager : secondaryMyNotesUndoManager
        }
        return annotationEraseTarget == .sharedNotes ? sharedNotesUndoManager : myNotesUndoManager
    }

    private func performAnnotationUndo() {
        guard activeAnnotationCanUndo else { return }
        activeAnnotationUndoManager?.undo()
        refreshAnnotationUndoAvailability()
    }

    private func performAnnotationRedo() {
        guard activeAnnotationCanRedo else { return }
        activeAnnotationUndoManager?.redo()
        refreshAnnotationUndoAvailability()
    }

    private func refreshAnnotationUndoAvailability() {
        if activeAnnotationCanvasSide == 1 {
            if annotationEraseTarget == .sharedNotes {
                secondarySharedNotesCanUndo = secondarySharedNotesUndoManager?.canUndo ?? false
                secondarySharedNotesCanRedo = secondarySharedNotesUndoManager?.canRedo ?? false
            } else {
                secondaryMyNotesCanUndo = secondaryMyNotesUndoManager?.canUndo ?? false
                secondaryMyNotesCanRedo = secondaryMyNotesUndoManager?.canRedo ?? false
            }
        } else if annotationEraseTarget == .sharedNotes {
            sharedNotesCanUndo = sharedNotesUndoManager?.canUndo ?? false
            sharedNotesCanRedo = sharedNotesUndoManager?.canRedo ?? false
        } else {
            myNotesCanUndo = myNotesUndoManager?.canUndo ?? false
            myNotesCanRedo = myNotesUndoManager?.canRedo ?? false
        }
    }

    private var annotationControls: some View {
        VStack {
            Spacer()
            HStack(alignment: .bottom, spacing: 12) {
                VStack(alignment: .leading, spacing: 9) {
                    if isAnnotationMenuExpanded {
                        annotationToolButton("pencil.tip", title: "Pen", selected: annotationTool == .pen) {
                            if annotationTool == .pen && penTapArmed {
                                // First tap selects Pen; the second tap opens Thickness.
                                showPenThicknessOptions = true
                            } else {
                                annotationEraseTarget = .myNotes
                                annotationTool = .pen
                                penTapArmed = true
                                eraserTapArmed = false
                                showEraserOptions = false
                                showPenColourOptions = false
                                isDrawingEnabled = true
                            }
                        }
                        .popover(isPresented: $showPenThicknessOptions, arrowEdge: .leading) {
                            VStack(alignment: .leading, spacing: 14) {
                                HStack {
                                    Text("Thickness")
                                        .font(.headline)
                                    Spacer()
                                    Text("\(penThicknessMillimeters, specifier: "%.1f") mm")
                                        .font(.subheadline.monospacedDigit())
                                        .foregroundStyle(.secondary)
                                }
                                Slider(value: $penThicknessMillimeters, in: 0.3...2.0, step: 0.1)
                                    .accessibilityLabel("Pen thickness")
                                    .accessibilityValue("\(penThicknessMillimeters, specifier: "%.1f") millimetres")
                                HStack {
                                    Text("0.3 mm")
                                    Spacer()
                                    Text("2.0 mm")
                                }
                                .font(.caption)
                                .foregroundStyle(.secondary)
                            }
                            .padding(16)
                            .frame(width: 270)
                            .presentationCompactAdaptation(.popover)
                        }
                        annotationToolButton("highlighter", title: "Highlighter", selected: annotationTool == .highlighter) {
                            penTapArmed = false
                            showPenThicknessOptions = false
                            annotationEraseTarget = .myNotes
                            annotationTool = .highlighter
                            eraserTapArmed = false
                            showEraserOptions = false
                            showPenColourOptions = false
                            isDrawingEnabled = true
                        }
                        Rectangle().fill(.secondary.opacity(0.35)).frame(width: 42, height: 1)
                        annotationToolButton("eraser", title: "Eraser", selected: annotationTool == .eraser) {
                            if eraserTapArmed {
                                // A second tap opens settings without changing the last erase mode.
                                showEraserOptions = true
                            } else {
                                // First tap activates the eraser using the last selected mode.
                                penTapArmed = false
                                showPenThicknessOptions = false
                                annotationTool = .eraser
                                isDrawingEnabled = true
                                eraserTapArmed = true
                            }
                        }
                        .popover(isPresented: $showEraserOptions, arrowEdge: .leading) {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("Eraser Mode").font(.headline)
                                Picker("Mode", selection: $eraserMode) {
                                    Text("Whole Stroke").tag(AnnotationEraserMode.wholeStroke)
                                    Text("Area").tag(AnnotationEraserMode.area)
                                }
                                .pickerStyle(.segmented)

                                if hasEditableLeaderSharedNotes {
                                    Divider()
                                    Text("Erase from").font(.caption).foregroundStyle(.secondary)
                                    Picker("Erase from", selection: $annotationEraseTarget) {
                                        Text("My Notes").tag(AnnotationEraseTarget.myNotes)
                                        Text("Shared Notes").tag(AnnotationEraseTarget.sharedNotes)
                                    }
                                    .pickerStyle(.segmented)
                                }

                                Text("Eraser Size").font(.caption).foregroundStyle(.secondary)
                                Slider(value: $eraserWidth, in: 8...64, step: 2)
                            }
                            .padding()
                            .frame(width: 260)
                        }
                        // Pen and Highlighter have independent four-slot quick palettes.
                        // Only Pen can open the editable 16-colour palette; Highlighter
                        // retains Build 77's original Yellow / Green / Blue / Red choices.
                        if annotationTool == .pen || annotationTool == .highlighter {
                            Rectangle().fill(.secondary.opacity(0.35)).frame(width: 42, height: 1)
                            VStack(alignment: .center, spacing: 8) {
                                ForEach(0..<4, id: \.self) { index in
                                    let isPen = annotationTool == .pen
                                    let swatchColor = isPen
                                        ? AnnotationPalette.colours[penQuickColorPaletteIndices[index]]
                                        : AnnotationPalette.highlighterColors[index]
                                    let isSelected = isPen ? penColorIndex == index : highlighterColorIndex == index
                                    Button {
                                        if isPen {
                                            if penColorIndex == index {
                                                // Tapping the active Pen slot opens its full 16-colour palette.
                                                showPenColourOptions = true
                                            } else {
                                                penColorIndex = index
                                            }
                                        } else {
                                            // Highlighter always selects one of its four Build 77 colours directly.
                                            highlighterColorIndex = index
                                        }
                                        eraserTapArmed = false
                                        isDrawingEnabled = true
                                    } label: {
                                        Circle()
                                            .fill(swatchColor)
                                            .frame(width: 25, height: 25)
                                            .overlay(Circle().stroke(isSelected ? Color.primary : .clear, lineWidth: 2).padding(-3))
                                            .frame(maxWidth: .infinity, alignment: .center)
                                    }
                                    .buttonStyle(.plain)
                                    .accessibilityLabel(isPen ? "Pen colour slot \(index + 1)" : "Highlighter colour \(index + 1)")
                                    .frame(maxWidth: .infinity, alignment: .center)
                                }
                            }
                            .frame(width: 44, alignment: .center)
                            .popover(isPresented: $showPenColourOptions, arrowEdge: .leading) {
                                VStack(alignment: .leading, spacing: 14) {
                                    Text("Colour")
                                        .font(.headline)
                                    LazyVGrid(
                                        columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: 8),
                                        spacing: 16
                                    ) {
                                        ForEach(AnnotationPalette.colours.indices, id: \.self) { paletteIndex in
                                            let isSelected = penQuickColorPaletteIndices[penColorIndex] == paletteIndex
                                            Button {
                                                penQuickColorPaletteIndices[penColorIndex] = paletteIndex
                                                showPenColourOptions = false
                                                isDrawingEnabled = true
                                            } label: {
                                                Circle()
                                                    .fill(AnnotationPalette.colours[paletteIndex])
                                                    .frame(width: 34, height: 34)
                                                    .overlay(Circle().stroke(Color.black.opacity(0.18), lineWidth: 1))
                                                    .overlay(Circle().stroke(isSelected ? Color.accentColor : .clear, lineWidth: 3).padding(-5))
                                                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                                                    .contentShape(Circle())
                                            }
                                            .buttonStyle(.plain)
                                            .accessibilityLabel("Colour \(paletteIndex + 1)")
                                            .accessibilityAddTraits(isSelected ? .isSelected : [])
                                        }
                                    }
                                }
                                .padding(18)
                                .frame(width: 390)
                                .presentationCompactAdaptation(.popover)
                            }
                            Rectangle().fill(.secondary.opacity(0.35)).frame(width: 42, height: 1)
                        }
                        annotationToolButton(
                            "arrow.uturn.backward",
                            title: "Undo",
                            selected: false,
                            tint: activeAnnotationCanUndo ? .primary : .gray.opacity(0.42)
                        ) {
                            performAnnotationUndo()
                        }
                        .disabled(!activeAnnotationCanUndo)
                        annotationToolButton(
                            "arrow.uturn.forward",
                            title: "Redo",
                            selected: false,
                            tint: activeAnnotationCanRedo ? .primary : .gray.opacity(0.42)
                        ) {
                            performAnnotationRedo()
                        }
                        .disabled(!activeAnnotationCanRedo)
                        Rectangle().fill(.secondary.opacity(0.35)).frame(width: 42, height: 1)
                        if hasLeaderSharedNotes {
                            annotationToolButton("person.crop.circle.badge.xmark", title: "Delete Leader Shared Notes on This Device", selected: false, tint: .red) {
                                showingDeleteSharedNotesConfirmation = true
                            }
                            .alert("Clear Shared Notes?", isPresented: $showingDeleteSharedNotesConfirmation) {
                                Button("Cancel", role: .cancel) { }
                                Button("Clear", role: .destructive) {
                                    deleteLeaderSharedNotesForThisDevice()
                                }
                            } message: {
                                Text("This removes only the shared handwriting. Your handwriting will not be cleared.")
                            }
                        }
                        annotationToolButton("trash", title: annotationEraseTarget == .sharedNotes ? "Clear Shared Handwriting on This Page" : "Clear Handwriting on This Page", selected: false, tint: .red) {
                            if annotationEraseTarget == .sharedNotes {
                                clearSharedAnnotationPage()
                            } else {
                                clearAllAnnotationDrawings()
                            }
                        }
                    }
                    HStack(spacing: 9) {
                        Button {
                            if isAnnotationMenuExpanded {
                                // Save the current page as the user closes the handwriting palette.
                                saveAnnotationDrawing(showToast: true)
                                annotationEraseTarget = .myNotes
                                penTapArmed = false
                                showPenThicknessOptions = false
                                isAnnotationMenuExpanded = false
                                isDrawingEnabled = false
                                eraserTapArmed = false
                                showEraserOptions = false
                            } else {
                                // Enter handwriting focus: show the writing tools,
                                // hide navigation/page/playback/adjustment controls.
                                bridge.controlsVisible = true
                                annotationEraseTarget = .myNotes
                                penTapArmed = false
                                isAnnotationMenuExpanded = true
                                isDrawingEnabled = true
                                isImageAdjustmentExpanded = false
                                showTempoPopover = false
                                showBarPopover = false
                                showEraserOptions = false
                            }
                        } label: {
                            Image(systemName: isAnnotationMenuExpanded ? "pencil.tip.crop.circle.fill" : "pencil.tip.crop.circle")
                                .font(.system(size: 23, weight: .semibold))
                                .foregroundStyle(Color.black)
                                .frame(width: 52, height: 52)
                                .background(Color.white, in: Circle())
                                .overlay(Circle().stroke(Color.primary.opacity(0.45), lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(isAnnotationMenuExpanded ? "Save and hide handwriting tools" : "Show handwriting tools")

                        if showHandwritingSavedToast {
                            Text("Handwriting Saved")
                                .font(.system(size: 13, weight: .medium))
                                .foregroundStyle(Color.primary)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(Color.white, in: Capsule())
                                .overlay(Capsule().stroke(Color.primary.opacity(0.12), lineWidth: 1))
                                .shadow(color: .black.opacity(0.10), radius: 6, y: 2)
                                .transition(.opacity)
                                .accessibilityLabel("Handwriting Saved")
                        }
                    }
                }
                Spacer()
            }
        }
        .padding(.leading, 20).padding(.bottom, 24)
        .animation(.easeInOut(duration: 0.14), value: showHandwritingSavedToast)
        .animation(.easeInOut(duration: 0.2), value: isDrawingEnabled)
        .onAppear {
            // Static image formats use the WebView path rather than PDFKit or MSCZ's
            // page-render callbacks, so activate their single annotation page here.
            if isVisualDocument && !isPagedDocument && !annotationPageLoaded {
                activateAnnotationPage(1)
            }
        }
    }

    private func openImageAdjustmentWorkspace() {
        withAnimation(.easeInOut(duration: 0.18)) {
            isImageAdjustmentExpanded = true
            if isAnnotationMenuExpanded {
                saveAnnotationDrawing(showToast: true)
            }
            annotationEraseTarget = .myNotes
            isAnnotationMenuExpanded = false
            isDrawingEnabled = false
            eraserTapArmed = false
            showEraserOptions = false
        }
    }

    private var imageAdjustmentWorkspace: some View {
        GeometryReader { geometry in
            ZStack {
                // Match the regular document viewer's full edge-to-edge viewport.
                // The controls float above the preview instead of shrinking its frame.
                DocumentWebView(
                    fileURL: fileURL,
                    rotationDegrees: $imageRotationDegrees,
                    brightness: $imageBrightness,
                    contrast: $imageContrast,
                    zoomScale: $imageZoomScale,
                    panX: $imagePanX,
                    panY: $imagePanY,
                    allowsImageGestures: true,
                    initialSettingsLoaded: imageAdjustmentSettingsLoaded,
                    onImageRectChanged: { imageContentRect = $0 }
                )
                .frame(width: geometry.size.width, height: geometry.size.height)
                .background(Color.white)
                .overlay(Rectangle().stroke(Color.primary.opacity(0.28), lineWidth: 1))

                VStack(spacing: 10) {
                    // Rotation controls and Save remain in the familiar top position.
                    HStack(spacing: 12) {
                        HStack(spacing: 10) {
                            Image(systemName: "rotate.left")
                                .foregroundStyle(.secondary)
                            Slider(value: $imageRotationDegrees, in: -5...5, step: 0.1)
                                .tint(.accentColor)
                            Image(systemName: "rotate.right")
                                .foregroundStyle(.secondary)
                            adjustmentResetButton {
                                imageRotationDegrees = 0
                            }
                        }
                        .padding(.horizontal, 14)
                        .frame(maxWidth: 430)
                        .frame(height: 50)
                        .background(Color.white, in: Capsule())
                        .overlay(Capsule().stroke(Color.primary.opacity(0.28), lineWidth: 1))
                        .shadow(color: .black.opacity(0.10), radius: 6, y: 2)

                        Button(action: resetAllImageAdjustments) {
                            Image(systemName: "arrow.counterclockwise")
                                .font(.system(size: 18, weight: .semibold))
                                .foregroundStyle(Color.accentColor)
                                .frame(width: 50, height: 50)
                                .background(Color.white, in: Circle())
                                .overlay(Circle().stroke(Color.primary.opacity(0.28), lineWidth: 1))
                                .shadow(color: .black.opacity(0.08), radius: 4, y: 1)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Reset all image adjustments")

                        Button(action: saveImageAdjustmentSettings) {
                            Image(systemName: "square.and.arrow.down")
                                .font(.system(size: 18, weight: .semibold))
                                .foregroundStyle(.white)
                                .frame(width: 50, height: 50)
                                .background(Color.accentColor, in: Circle())
                                .overlay(Circle().stroke(Color.primary.opacity(0.12), lineWidth: 1))
                                .shadow(color: .black.opacity(0.08), radius: 4, y: 1)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Save image adjustments")
                    }
                    .frame(maxWidth: 620)

                    Spacer(minLength: 0)

                    // Zoom is adjustable by either this slider or the two-finger gesture.
                    HStack(spacing: 10) {
                        Image(systemName: "minus.magnifyingglass")
                            .foregroundStyle(.secondary)
                        Slider(value: $imageZoomScale, in: 0.9...5, step: 0.05)
                            .tint(.accentColor)
                            .accessibilityLabel("Image zoom")
                        Image(systemName: "plus.magnifyingglass")
                            .foregroundStyle(.secondary)
                        Text(String(format: "%.1f×", imageZoomScale))
                            .font(.system(size: 13, weight: .semibold, design: .rounded))
                            .monospacedDigit()
                            .frame(minWidth: 42, alignment: .trailing)
                        adjustmentResetButton {
                            imageZoomScale = 1
                            imagePanX = 0
                            imagePanY = 0
                        }
                    }
                    .padding(.horizontal, 14)
                    .frame(maxWidth: 430)
                    .frame(height: 48)
                    .background(Color.white, in: Capsule())
                    .overlay(Capsule().stroke(Color.primary.opacity(0.28), lineWidth: 1))
                    .shadow(color: .black.opacity(0.10), radius: 6, y: 2)
                }
                .padding(.top, 56)
                .padding(.bottom, 56)
                .padding(.horizontal, 16)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)

                HStack {
                    verticalImageAdjustment(
                        symbol: "sun.max",
                        value: $imageBrightness
                    ) {
                        imageBrightness = 0
                    }
                    Spacer(minLength: 0)
                    verticalImageAdjustment(
                        symbol: "circle.lefthalf.filled",
                        value: $imageContrast
                    ) {
                        imageContrast = 0
                    }
                }
                .padding(.horizontal, 8)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .frame(width: geometry.size.width, height: geometry.size.height)
            .background(Color(uiColor: .systemGroupedBackground))
            .clipped()
        }
        .ignoresSafeArea()
        .preferredColorScheme(.light)
    }

    private func resetAllImageAdjustments() {
        imageRotationDegrees = 0
        imageBrightness = 0
        imageContrast = 0
        imageZoomScale = 1
        imagePanX = 0
        imagePanY = 0
    }

    private func adjustmentResetButton(action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: "arrow.counterclockwise")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(Color.accentColor)
                .frame(width: 34, height: 34)
                .background(Color(uiColor: .secondarySystemBackground), in: Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Reset adjustment")
    }

    private func verticalImageAdjustment(
        symbol: String,
        value: Binding<Double>,
        reset: @escaping () -> Void
    ) -> some View {
        VStack(spacing: 10) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(.primary)
            Slider(value: value, in: -100...100, step: 1)
                .rotationEffect(.degrees(-90))
                .frame(width: 176)
                .frame(width: 38, height: 176)
                .tint(.accentColor)
            adjustmentResetButton(action: reset)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 14)
        .frame(width: 58)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 18))
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color.primary.opacity(0.28), lineWidth: 1))
        .shadow(color: .black.opacity(0.10), radius: 6, y: 2)
    }

    private var imageAdjustmentDirectoryURL: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ScoreImageAdjustments", isDirectory: true)
    }

    private var imageAdjustmentFileURL: URL {
        imageAdjustmentDirectoryURL.appendingPathComponent("\(annotationFileKey).json")
    }

    private var imageAdjustmentSettingsIdentity: String {
        imageAdjustmentFileURL.standardizedFileURL.path
    }

    @ViewBuilder
    private func sharedAnnotationLayer(
        drawing: Binding<PKDrawing>,
        image: UIImage?,
        allowsEditing: Bool,
        undoManager: Binding<UndoManager?>? = nil,
        canUndo: Binding<Bool>? = nil,
        canRedo: Binding<Bool>? = nil,
        pageReady: Bool? = nil,
        onInteraction: (() -> Void)? = nil
    ) -> some View {
        ZStack {
            if let image {
                GeometryReader { geometry in
                    Image(uiImage: image)
                        .resizable()
                        .interpolation(.high)
                        .scaledToFill()
                        .frame(width: geometry.size.width, height: geometry.size.height)
                        .clipped()
                }
                .allowsHitTesting(false)
            }
            if allowsEditing || !drawing.wrappedValue.strokes.isEmpty {
                PencilAnnotationCanvas(
                    drawing: drawing,
                    // Shared Notes are an erase-only layer. Never attach a pen or
                    // highlighter tool to this canvas, even if another control
                    // changes the active My Notes tool in the same SwiftUI update.
                    tool: .eraser,
                    color: currentAnnotationColor,
                    penThicknessMillimeters: penThicknessMillimeters,
                    eraserWidth: eraserWidth,
                    eraserMode: eraserMode,
                    undoManager: undoManager ?? .constant(nil),
                    canUndo: canUndo ?? .constant(false),
                    canRedo: canRedo ?? .constant(false),
                    reportsUndoState: allowsEditing,
                    onDrawingInteraction: onInteraction
                )
                .allowsHitTesting(
                    allowsEditing && isDrawingEnabled && annotationTool == .eraser
                    && annotationEraseTarget == .sharedNotes
                    && bridge.controlsVisible && (pageReady ?? annotationPageDisplayReady)
                )
                .simultaneousGesture(TapGesture().onEnded { onInteraction?() })
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func loadImageAdjustmentSettings() {
        let sourceURL: URL
        let data: Data
        if let currentData = try? Data(contentsOf: imageAdjustmentFileURL) {
            sourceURL = imageAdjustmentFileURL
            data = currentData
        } else if let legacyURL = previousScopedImageAdjustmentFileURL,
                  let legacyData = try? Data(contentsOf: legacyURL) {
            sourceURL = legacyURL
            data = legacyData
        } else if let legacyURL = previousStandaloneImageAdjustmentFileURL,
                  let legacyData = try? Data(contentsOf: legacyURL) {
            sourceURL = legacyURL
            data = legacyData
        } else {
            return
        }
        guard let settings = try? JSONDecoder().decode(ImageAdjustmentSettings.self, from: data) else { return }
        imageRotationDegrees = settings.rotationDegrees
        imageBrightness = settings.brightness
        imageContrast = settings.contrast
        imageZoomScale = min(5, max(0.9, settings.zoomScale))
        imagePanX = settings.panX
        imagePanY = settings.panY

        // Copy legacy path-based settings to the new Score ID key without
        // deleting the original file; existing user data remains recoverable.
        if sourceURL != imageAdjustmentFileURL {
            do {
                try FileManager.default.createDirectory(at: imageAdjustmentDirectoryURL, withIntermediateDirectories: true)
                try data.write(to: imageAdjustmentFileURL, options: .atomic)
            } catch {
                print("Could not migrate image adjustment settings: \(error.localizedDescription)")
            }
        }
    }

    private var previousScopedImageAdjustmentFileURL: URL? {
        guard let setlistNamespace, trackID != nil else { return nil }
        let identity = "setlist:\(setlistNamespace)|score:\(fileURL.standardizedFileURL.path)"
        let key = SHA256.hash(data: Data(identity.utf8)).map { String(format: "%02x", $0) }.joined()
        return imageAdjustmentDirectoryURL.appendingPathComponent("\(key).json")
    }

    /// Build 90 standalone image settings used the absolute sandbox path as
    /// their key. Migrate them to the permanent Score ID key on first open.
    private var previousStandaloneImageAdjustmentFileURL: URL? {
        guard setlistNamespace == nil else { return nil }
        let path = fileURL.standardizedFileURL.path
        let key = SHA256.hash(data: Data(path.utf8)).map { String(format: "%02x", $0) }.joined()
        return imageAdjustmentDirectoryURL.appendingPathComponent("\(key).json")
    }

    private func saveImageAdjustmentSettings() {
        let settings = ImageAdjustmentSettings(
            rotationDegrees: imageRotationDegrees,
            brightness: imageBrightness,
            contrast: imageContrast,
            zoomScale: imageZoomScale,
            panX: imagePanX,
            panY: imagePanY
        )
        do {
            try FileManager.default.createDirectory(
                at: imageAdjustmentDirectoryURL,
                withIntermediateDirectories: true
            )
            let data = try JSONEncoder().encode(settings)
            try data.write(to: imageAdjustmentFileURL, options: .atomic)
            withAnimation(.easeInOut(duration: 0.18)) {
                isImageAdjustmentExpanded = false
            }
            bridge.controlsVisible = true
        } catch {
            imageAdjustmentSaveError = error.localizedDescription
        }
    }

    private func annotationToolButton(_ symbol: String, title: String, selected: Bool, tint: Color = .primary, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 19, weight: .medium))
                .foregroundStyle(selected ? Color.accentColor : tint)
                .frame(width: 44, height: 44).background(Color.white, in: Circle())
                .overlay(Circle().stroke(Color.primary.opacity(0.45), lineWidth: 1))
        }.buttonStyle(.plain).accessibilityLabel(title)
    }

    private var resolvedLibraryScoreID: String? {
        if let libraryScoreID { return libraryScoreID }
        let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let scoreRoot = documents.appendingPathComponent("MeloScore", isDirectory: true)
        guard fileURL.standardizedFileURL.path.hasPrefix(scoreRoot.standardizedFileURL.path + "/") else { return nil }
        return LibraryMetadataStore.shared.ensureScoreID(for: fileURL, scoreRootURL: scoreRoot)
    }

    private func registerAnnotationMetadata(for page: Int, fileURL: URL, layer: LibraryMetadataStore.AnnotationLayer) {
        _ = LibraryMetadataStore.shared.ensureAnnotationID(
            scoreID: resolvedLibraryScoreID,
            setlistID: setlistNamespace,
            trackID: trackID,
            pageNumber: max(1, page),
            layer: layer,
            fileURL: fileURL
        )
    }

    private var annotationDirectoryURL: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ScoreAnnotations", isDirectory: true)
    }

    private var annotationFileKey: String {
        let path = fileURL.standardizedFileURL.path
        let scopedIdentity: String
        if let setlistNamespace, let trackID {
            // Keep the existing Build 69+ key to preserve current Setlist handwriting.
            scopedIdentity = "setlist:\(setlistNamespace)|score-id:\(trackID)"
        } else if let resolvedLibraryScoreID {
            scopedIdentity = "library-score-id:\(resolvedLibraryScoreID)"
        } else {
            scopedIdentity = setlistNamespace.map { "setlist:\($0)|score:\(path)" } ?? path
        }
        let pathData = Data(scopedIdentity.utf8)
        return SHA256.hash(data: pathData).map { String(format: "%02x", $0) }.joined()
    }

    /// Previous Build 69+ path-based key. Existing private notes are migrated
    /// to the permanent Score ID key the first time this score is opened.
    private func previousScopedAnnotationFileURL(for page: Int) -> URL? {
        guard let setlistNamespace, trackID != nil else { return nil }
        let scopedIdentity = "setlist:\(setlistNamespace)|score:\(fileURL.standardizedFileURL.path)"
        let key = SHA256.hash(data: Data(scopedIdentity.utf8)).map { String(format: "%02x", $0) }.joined()
        return annotationDirectoryURL.appendingPathComponent("\(key)-page-\(max(1, page)).drawing")
    }

    private func annotationFileURL(for page: Int) -> URL {
        annotationDirectoryURL.appendingPathComponent("\(annotationFileKey)-page-\(max(1, page)).drawing")
    }

    /// Build 69+ standalone handwriting used SHA-256 of the absolute sandbox path.
    /// Read it once and migrate to the permanent Library Score ID key.
    private func previousStandaloneAnnotationFileURL(for page: Int) -> URL? {
        guard setlistNamespace == nil else { return nil }
        let path = fileURL.standardizedFileURL.path
        let key = SHA256.hash(data: Data(path.utf8)).map { String(format: "%02x", $0) }.joined()
        return annotationDirectoryURL.appendingPathComponent("\(key)-page-\(max(1, page)).drawing")
    }

    // Build 28 used the complete file path encoded as hex for the drawing filename.
    // Read that legacy path once and migrate it to a fixed-length SHA-256 filename.
    private func legacyAnnotationFileURL(for page: Int) -> URL {
        let legacyKey = Data(fileURL.standardizedFileURL.path.utf8)
            .map { String(format: "%02x", $0) }.joined()
        return annotationDirectoryURL.appendingPathComponent("\(legacyKey)-page-\(max(1, page)).drawing")
    }

    private var leaderSharedScoreDirectoryURL: URL? {
        guard let setlistNamespace, let trackID else { return nil }
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("LeaderSharedAnnotations", isDirectory: true)
            .appendingPathComponent(setlistNamespace, isDirectory: true)
            .appendingPathComponent(trackID, isDirectory: true)
    }

    private var hasLeaderSharedNotes: Bool {
        guard let directory = leaderSharedScoreDirectoryURL,
              let files = try? FileManager.default.contentsOfDirectory(atPath: directory.path) else { return false }
        return files.contains(where: { ["png", "drawing", "json"].contains(URL(fileURLWithPath: $0).pathExtension.lowercased()) })
    }

    private var hasEditableLeaderSharedNotes: Bool {
        guard let directory = leaderSharedScoreDirectoryURL,
              let files = try? FileManager.default.contentsOfDirectory(atPath: directory.path) else { return false }
        return files.contains(where: {
            let name = $0.lowercased()
            return name.hasSuffix(".drawing") || name.hasSuffix(".strokes.json")
        })
    }

    private func verifiedSharedHandwritingPayload(for page: Int) -> SetlistSharingService.SharedHandwritingPagePayload? {
        if let prepared = preparedSharedHandwritingPages[page] { return prepared }
        guard let directory = leaderSharedScoreDirectoryURL,
              let indexData = try? Data(contentsOf: directory.deletingLastPathComponent().appendingPathComponent("index.json")),
              let index = try? JSONDecoder().decode(SetlistSharingService.SharedAnnotationIndex.self, from: indexData),
              let expectedChecksum = index.scoreChecksums[trackID ?? ""],
              let scoreData = try? Data(contentsOf: fileURL, options: [.mappedIfSafe]),
              SetlistSharingService.sha256(scoreData) == expectedChecksum else {
            return nil
        }
        let base = directory.appendingPathComponent("page-\(max(1, page))")
        return SetlistSharingService.SharedHandwritingPagePayload(
            drawingData: try? Data(contentsOf: base.appendingPathExtension("drawing")),
            portableDrawingData: try? Data(contentsOf: base.appendingPathExtension("strokes.json")),
            pngData: try? Data(contentsOf: base.appendingPathExtension("png")),
            backgroundPNGData: try? Data(contentsOf: base.appendingPathExtension("background.png"))
        )
    }

    private func loadSharedHandwriting(for page: Int) -> (drawing: PKDrawing, image: UIImage?) {
        guard hasLeaderSharedNotes,
              let payload = verifiedSharedHandwritingPayload(for: page) else {
            return (PKDrawing(), nil)
        }
        let rawDrawing = payload.drawingData.flatMap { try? PKDrawing(data: $0) }
            ?? payload.portableDrawingData.flatMap {
                SetlistSharingService.makePKDrawing(fromPortableData: $0, canvasSize: currentAnnotationCanvasSize(for: page))
            } ?? PKDrawing()
        let sharedMetricsURL = sharedAnnotationCanvasMetricsURL(for: page)
        let sharedMetricsAreAvailable = sharedMetricsURL.map { FileManager.default.fileExists(atPath: $0.path) } ?? false
        let metricsURL = sharedMetricsAreAvailable ? sharedMetricsURL : annotationCanvasMetricsURL(for: page)
        let drawing = drawingMappedToCurrentCanvas(
            rawDrawing,
            page: page,
            metricsURL: metricsURL,
            persistViewportMigration: false
        )
        let backgroundData = drawing.strokes.isEmpty ? (payload.pngData ?? payload.backgroundPNGData) : payload.backgroundPNGData
        let rawPreview = backgroundData.flatMap { UIImage(data: $0) }
        let preview = rawPreview.map { remapLegacySharedPreview($0, for: page) } ?? nil
        return (drawing, preview)
    }

    /// Legacy Shared Notes PNGs were rendered over the old full-view/half-view
    /// annotation slot. Crop the same renderer-measured page area used for vector
    /// strokes so the read-only raster base stays aligned with the migrated vectors.
    private func remapLegacySharedPreview(_ image: UIImage, for page: Int) -> UIImage {
        guard !isPagedDocument,
              let metricsURL = sharedAnnotationCanvasMetricsURL(for: page),
              let metricsData = try? Data(contentsOf: FileManager.default.fileExists(atPath: metricsURL.path)
                ? metricsURL : annotationCanvasMetricsURL(for: page)),
              let metrics = try? JSONDecoder().decode(AnnotationCanvasMetrics.self, from: metricsData),
              metrics.pageRectBased != true,
              let sourceRect = legacyAnnotationSourceRect(for: page, savedCanvasSize: metrics.size),
              let cgImage = image.cgImage else { return image }

        let scale = image.scale
        let pixelRect = CGRect(
            x: sourceRect.minX * scale,
            y: sourceRect.minY * scale,
            width: sourceRect.width * scale,
            height: sourceRect.height * scale
        ).integral
        let imageBounds = CGRect(x: 0, y: 0, width: cgImage.width, height: cgImage.height)
        let cropRect = pixelRect.intersection(imageBounds)
        guard cropRect.width > 1, cropRect.height > 1,
              let cropped = cgImage.cropping(to: cropRect),
              let targetFrame = annotationOverlayFrame(for: page, viewportSize: viewerSize) else {
            return image
        }
        let croppedImage = UIImage(cgImage: cropped, scale: scale, orientation: image.imageOrientation)
        UIGraphicsBeginImageContextWithOptions(targetFrame.size, false, scale)
        croppedImage.draw(in: CGRect(origin: .zero, size: targetFrame.size))
        let mapped = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        return mapped ?? image
    }

    private func sharedNativeDrawingURL(for page: Int) -> URL? {
        leaderSharedScoreDirectoryURL?.appendingPathComponent("page-\(max(1, page)).drawing")
    }

    private func sharedPortableDrawingURL(for page: Int) -> URL? {
        leaderSharedScoreDirectoryURL?.appendingPathComponent("page-\(max(1, page)).strokes.json")
    }

    private func sharedBackgroundPNGURL(for page: Int) -> URL? {
        leaderSharedScoreDirectoryURL?.appendingPathComponent("page-\(max(1, page)).background.png")
    }

    private func persistSharedAnnotationDrawing(_ drawing: PKDrawing, for page: Int, canvasSize: CGSize? = nil) -> Bool {
        guard let directory = leaderSharedScoreDirectoryURL,
              hasLeaderSharedNotes || !drawing.strokes.isEmpty else { return true }
        if drawing.strokes.isEmpty {
            let nativeURL = sharedNativeDrawingURL(for: page)
            let portableURL = sharedPortableDrawingURL(for: page)
            let hadEditableLayer = (nativeURL.map { FileManager.default.fileExists(atPath: $0.path) } ?? false)
                || (portableURL.map { FileManager.default.fileExists(atPath: $0.path) } ?? false)
            if hadEditableLayer {
                if let nativeURL { try? FileManager.default.removeItem(at: nativeURL) }
                if let portableURL { try? FileManager.default.removeItem(at: portableURL) }
                if let pngURL = leaderSharedScoreDirectoryURL?.appendingPathComponent("page-\(max(1, page)).png") {
                    try? FileManager.default.removeItem(at: pngURL)
                }
                let backgroundData = sharedBackgroundPNGURL(for: page).flatMap { try? Data(contentsOf: $0) }
                sharedAnnotationDrawing = PKDrawing()
                sharedAnnotationImage = backgroundData.flatMap { UIImage(data: $0) }
                sharedAnnotationDisplayReady = sharedAnnotationImage != nil
                if let backgroundData {
                    preparedSharedHandwritingPages[page] = SetlistSharingService.SharedHandwritingPagePayload(
                        drawingData: nil,
                        portableDrawingData: nil,
                        pngData: backgroundData,
                        backgroundPNGData: backgroundData
                    )
                } else {
                    preparedSharedHandwritingPages.removeValue(forKey: page)
                }
            }
            return true
        }
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let nativeData = drawing.dataRepresentation()
            let resolvedCanvasSize = canvasSize
                ?? activeAnnotationCanvasSizes[page]
                ?? annotationOverlayFrame(for: page, viewportSize: viewerSize)?.size
                ?? bridge.previousScorePageRects[page]?.size
                ?? currentAnnotationCanvasSize(for: page)
            let metrics = try JSONEncoder().encode(AnnotationCanvasMetrics(
                resolvedCanvasSize,
                pageRectBased: isPagedDocument || annotationCanvasIsPageRectBased || annotationOverlayFrame(for: page, viewportSize: viewerSize) != nil,
                viewportBased: isVisualDocument && !isPagedDocument ? true : nil
            ))
            guard let metricsURL = sharedAnnotationCanvasMetricsURL(for: page) else {
                throw SetlistSharingService.BundleError.couldNotWrite
            }
            try metrics.write(to: metricsURL, options: .atomic)
            let portableData = try SetlistSharingService.portableHandwritingData(from: drawing, canvasSize: resolvedCanvasSize)
            if let nativeURL = sharedNativeDrawingURL(for: page) {
                try nativeData.write(to: nativeURL, options: .atomic)
            }
            if let portableURL = sharedPortableDrawingURL(for: page) {
                try portableData.write(to: portableURL, options: .atomic)
            }
            // When a legacy PNG-only shared layer is edited for the first time,
            // preserve that original raster below the new editable vector strokes.
            if let backgroundImage = sharedAnnotationImage,
               let backgroundURL = sharedBackgroundPNGURL(for: page),
               let backgroundData = backgroundImage.pngData() {
                try backgroundData.write(to: backgroundURL, options: .atomic)
            }

            // The PNG is a compatibility preview. Keep any separate raster base
            // underneath the editable vectors so other platforms can preview the
            // whole layer while iPadOS continues editing the actual Strokes.
            let canvasSize = resolvedCanvasSize
            let renderedDrawing = drawing.image(from: CGRect(origin: .zero, size: canvasSize), scale: UIScreen.main.scale)
            let finalPreview: UIImage
            if let backgroundImage = sharedAnnotationImage {
                UIGraphicsBeginImageContextWithOptions(canvasSize, false, UIScreen.main.scale)
                backgroundImage.draw(in: CGRect(origin: .zero, size: canvasSize))
                renderedDrawing.draw(in: CGRect(origin: .zero, size: canvasSize))
                finalPreview = UIGraphicsGetImageFromCurrentImageContext() ?? renderedDrawing
                UIGraphicsEndImageContext()
            } else {
                finalPreview = renderedDrawing
            }
            guard let previewData = finalPreview.pngData() else {
                throw SetlistSharingService.BundleError.couldNotWrite
            }
            let pngURL = directory.appendingPathComponent("page-\(max(1, page)).png")
            try previewData.write(to: pngURL, options: .atomic)
            preparedSharedHandwritingPages[page] = SetlistSharingService.SharedHandwritingPagePayload(
                drawingData: nativeData,
                portableDrawingData: portableData,
                pngData: previewData,
                backgroundPNGData: sharedAnnotationImage?.pngData()
            )
            if let nativeURL = sharedNativeDrawingURL(for: page) {
                registerAnnotationMetadata(for: page, fileURL: nativeURL, layer: .shared)
            }
            sharedAnnotationDisplayReady = true
            return true
        } catch {
            print("Could not save shared handwriting: \(error.localizedDescription)")
            return false
        }
    }

    private func deleteLeaderSharedNotesForThisDevice() {
        guard let directory = leaderSharedScoreDirectoryURL else { return }
        try? FileManager.default.removeItem(at: directory)
        sharedAnnotationDrawing = PKDrawing()
        sharedAnnotationImage = nil
        sharedAnnotationDisplayReady = false
        secondarySharedAnnotationDrawing = PKDrawing()
        secondarySharedAnnotationImage = nil
        secondarySharedAnnotationDisplayReady = false
        preparedSharedHandwritingPages.removeAll()
        sharedPageTransitionIsActive = false
        sharedPageTransitionHasStarted = false
        sharedPageTransitionTargetPage = nil
        outgoingSharedAnnotationDrawing = PKDrawing()
        outgoingSharedAnnotationImage = nil
        outgoingSecondarySharedAnnotationDrawing = PKDrawing()
        outgoingSecondarySharedAnnotationImage = nil
        sharedNotesUndoManager?.removeAllActions()
        secondarySharedNotesUndoManager?.removeAllActions()
        sharedNotesCanUndo = false
        sharedNotesCanRedo = false
        annotationEraseTarget = .myNotes
    }

    private func loadDrawing(for page: Int) -> PKDrawing {
        let currentURL = annotationFileURL(for: page)
        if let data = try? Data(contentsOf: currentURL),
           let drawing = try? PKDrawing(data: data) {
            registerAnnotationMetadata(for: page, fileURL: currentURL, layer: .personal)
            return drawingMappedToCurrentCanvas(drawing, page: page)
        }

        if let previousURL = previousScopedAnnotationFileURL(for: page),
           let data = try? Data(contentsOf: previousURL),
           let drawing = try? PKDrawing(data: data) {
            do {
                try FileManager.default.createDirectory(at: annotationDirectoryURL, withIntermediateDirectories: true)
                try data.write(to: currentURL, options: .atomic)
            } catch {
                print("Could not migrate Score ID handwriting: \(error.localizedDescription)")
            }
            registerAnnotationMetadata(for: page, fileURL: currentURL, layer: .personal)
            return drawingMappedToCurrentCanvas(drawing, page: page)
        }

        if let previousURL = previousStandaloneAnnotationFileURL(for: page),
           let data = try? Data(contentsOf: previousURL),
           let drawing = try? PKDrawing(data: data) {
            do {
                try FileManager.default.createDirectory(at: annotationDirectoryURL, withIntermediateDirectories: true)
                try data.write(to: currentURL, options: .atomic)
            } catch {
                print("Could not migrate Library Score ID handwriting: \(error.localizedDescription)")
            }
            registerAnnotationMetadata(for: page, fileURL: currentURL, layer: .personal)
            return drawingMappedToCurrentCanvas(drawing, page: page)
        }

        let legacyURL = legacyAnnotationFileURL(for: page)
        if setlistNamespace == nil,
           let data = try? Data(contentsOf: legacyURL),
           let drawing = try? PKDrawing(data: data) {
            do {
                try FileManager.default.createDirectory(at: annotationDirectoryURL, withIntermediateDirectories: true)
                try data.write(to: currentURL, options: .atomic)
                try? FileManager.default.removeItem(at: legacyURL)
            } catch {
                print("Could not migrate legacy handwriting: \(error.localizedDescription)")
            }
            registerAnnotationMetadata(for: page, fileURL: currentURL, layer: .personal)
            return drawingMappedToCurrentCanvas(drawing, page: page)
        }
        return PKDrawing()
    }

    private func remapVisibleAnnotationCanvases(from oldSize: CGSize, to newSize: CGSize) {
        guard oldSize.width > 0, oldSize.height > 0,
              newSize.width > 0, newSize.height > 0 else { return }

        if isPagedDocument {
            // A PDF's visible crop box can be smaller than the half-screen slot.
            // Older builds stored handwriting in that slot; Build 104 displays
            // and stores it in the actual PDF page rectangle. Convert the old
            // full-slot coordinates only once, then keep all later changes local
            // to the page. Never write a layout-only conversion back to disk.
            let primaryPageSize = annotationPageSizes[annotationPage]
            let sourceRect = annotationCanvasIsPageRectBased
                ? CGRect(origin: .zero, size: oldSize)
                : fittedPageRect(pageSize: primaryPageSize, in: oldSize)

            guard annotationPageLoaded else {
                annotationCanvasSizeInUse = newSize
                annotationCanvasIsPageRectBased = true
                return
            }

            annotationDrawing = remapDrawing(annotationDrawing, from: oldSize, to: newSize, sourceRect: sourceRect)
            sharedAnnotationDrawing = remapDrawing(sharedAnnotationDrawing, from: oldSize, to: newSize, sourceRect: sourceRect)

            if let page = secondaryAnnotationPage {
                let secondSourceRect = annotationCanvasIsPageRectBased
                    ? CGRect(origin: .zero, size: oldSize)
                    : fittedPageRect(pageSize: annotationPageSizes[page] ?? primaryPageSize, in: oldSize)
                secondaryAnnotationDrawing = remapDrawing(
                    secondaryAnnotationDrawing, from: oldSize, to: newSize, sourceRect: secondSourceRect
                )
                secondarySharedAnnotationDrawing = remapDrawing(
                    secondarySharedAnnotationDrawing, from: oldSize, to: newSize, sourceRect: secondSourceRect
                )
            }
            annotationCanvasSizeInUse = newSize
            annotationCanvasIsPageRectBased = true
            return
        }

        guard oldSize != newSize else { return }
        guard annotationPageLoaded else {
            annotationCanvasSizeInUse = newSize
            return
        }

        // Non-PDF score renderers continue to use their page-local viewport size.
        // PDF documents take the crop-box path above because their page can be
        // letterboxed inside the viewport.
        _ = persistDrawing(annotationDrawing, for: annotationPage, canvasSize: oldSize)
        if let page = secondaryAnnotationPage {
            _ = persistDrawing(secondaryAnnotationDrawing, for: page, canvasSize: oldSize)
        }
        if annotationEraseTarget == .sharedNotes || !sharedAnnotationDrawing.strokes.isEmpty {
            _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage, canvasSize: oldSize)
        }
        if let page = secondaryAnnotationPage,
           annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
            _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: page, canvasSize: oldSize)
        }

        annotationDrawing = remapDrawing(annotationDrawing, from: oldSize, to: newSize)
        secondaryAnnotationDrawing = remapDrawing(secondaryAnnotationDrawing, from: oldSize, to: newSize)
        sharedAnnotationDrawing = remapDrawing(sharedAnnotationDrawing, from: oldSize, to: newSize)
        secondarySharedAnnotationDrawing = remapDrawing(secondarySharedAnnotationDrawing, from: oldSize, to: newSize)
        annotationCanvasSizeInUse = newSize

        _ = persistDrawing(annotationDrawing, for: annotationPage, canvasSize: newSize)
        if let page = secondaryAnnotationPage {
            _ = persistDrawing(secondaryAnnotationDrawing, for: page, canvasSize: newSize)
        }
        if annotationEraseTarget == .sharedNotes || !sharedAnnotationDrawing.strokes.isEmpty {
            _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage, canvasSize: newSize)
        }
        if let page = secondaryAnnotationPage,
           annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
            _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: page, canvasSize: newSize)
        }
    }

    private func annotationCanvasSize(for size: CGSize) -> CGSize {
        guard size.width > 0, size.height > 0 else { return .zero }
        let supportsSpread = bridge.pageCount > 1 && (isPagedDocument || !isVisualDocument)
        let isSpread = supportsSpread && size.width > size.height
        return CGSize(width: isSpread ? size.width / 2 : size.width, height: size.height)
    }

    private func fittedMSCZPageRect(page: Int, pageSize: CGSize, in canvasSize: CGSize) -> CGRect {
        guard pageSize.width > 0, pageSize.height > 0,
              canvasSize.width > 0, canvasSize.height > 0 else {
            return CGRect(origin: .zero, size: canvasSize)
        }
        let spread = usesLandscapeSpread
        // MSCZ spreads are normalized to odd/even facing-page pairs. Do not
        // compare against annotationPage here: during rotation that state can
        // still refer to the outgoing even page while the renderer is anchoring
        // the new spread at its odd left page.
        let isRightPage = spread && page.isMultiple(of: 2)
        // CSS: score host horizontal padding = 10+10, spread gap = 10,
        // right cell starts 5 pt before its half-screen slot's origin.
        let availableWidth = max(1, canvasSize.width - (spread ? 15 : 20))
        let availableHeight = max(1, canvasSize.height - 20)
        let scale = min(availableWidth / pageSize.width, availableHeight / pageSize.height)
        let fittedSize = CGSize(width: pageSize.width * scale, height: pageSize.height * scale)
        let cellOriginX: CGFloat = spread ? (isRightPage ? 5 : 10) : 10
        return CGRect(
            x: cellOriginX + (availableWidth - fittedSize.width) / 2,
            y: (availableHeight - fittedSize.height) / 2,
            width: fittedSize.width,
            height: fittedSize.height
        )
    }

    private func fittedPageRect(pageSize: CGSize?, in canvasSize: CGSize) -> CGRect {
        guard canvasSize.width > 0, canvasSize.height > 0,
              let pageSize, pageSize.width > 0, pageSize.height > 0 else {
            return CGRect(origin: .zero, size: canvasSize)
        }
        let scale = min(canvasSize.width / pageSize.width, canvasSize.height / pageSize.height)
        let fittedSize = CGSize(width: pageSize.width * scale, height: pageSize.height * scale)
        return CGRect(
            x: (canvasSize.width - fittedSize.width) / 2,
            y: (canvasSize.height - fittedSize.height) / 2,
            width: fittedSize.width,
            height: fittedSize.height
        )
    }

    private func updatePDFAnnotationPageLayout(rects: [Int: CGRect], pageSizes: [Int: CGSize]) {
        guard isPagedDocument else { return }
        let previousRects = annotationPageRects
        if previousRects != rects { annotationPageRects = rects }
        if annotationPageSizes != pageSizes { annotationPageSizes = pageSizes }

        // A rotation can make the secondary PDF page visible just after the
        // SwiftUI geometry callback. If it was intentionally deferred until its
        // crop box arrived, load it now from its own saved page-local metrics.
        if let secondPage = secondaryAnnotationPage,
           secondaryAnnotationNeedsPDFMapping, rects[secondPage] != nil {
            secondaryAnnotationDrawing = loadDrawing(for: secondPage)
            let secondShared = loadSharedHandwriting(for: secondPage)
            secondarySharedAnnotationDrawing = secondShared.drawing
            secondarySharedAnnotationImage = secondShared.image
            secondarySharedAnnotationDisplayReady = !secondShared.drawing.strokes.isEmpty || secondShared.image != nil
            secondaryAnnotationNeedsPDFMapping = false
        }

        guard let pageRect = rects[annotationPage] else { return }

        let newPageSize = pageRect.size
        guard newPageSize.width > 0, newPageSize.height > 0 else { return }
        if annotationCanvasSizeInUse.width <= 0 || annotationCanvasSizeInUse.height <= 0 {
            annotationCanvasSizeInUse = newPageSize
            annotationCanvasIsPageRectBased = true
        } else if !annotationCanvasIsPageRectBased || annotationCanvasSizeInUse != newPageSize {
            remapVisibleAnnotationCanvases(from: annotationCanvasSizeInUse, to: newPageSize)
        }

        // PDFKit can publish the new page number just before its converted crop
        // box is available. Delay loading that page's drawings until both agree,
        // so they are never first mapped to a temporary full-screen rectangle.
        if !annotationPageLoaded, annotationPageRects[annotationPage] != nil {
            DispatchQueue.main.async {
                self.activateAnnotationPage(self.annotationPage)
            }
        }
    }

    private func remapDrawing(
        _ drawing: PKDrawing,
        from oldSize: CGSize,
        to newSize: CGSize,
        sourceRect: CGRect? = nil
    ) -> PKDrawing {
        guard !drawing.strokes.isEmpty,
              oldSize.width > 0, oldSize.height > 0,
              newSize.width > 0, newSize.height > 0 else { return drawing }
        let source = sourceRect ?? CGRect(origin: .zero, size: oldSize)
        guard source.width > 0, source.height > 0 else { return drawing }
        let scaleX = newSize.width / source.width
        let scaleY = newSize.height / source.height
        let transform = CGAffineTransform(
            a: scaleX, b: 0, c: 0, d: scaleY,
            tx: -source.minX * scaleX, ty: -source.minY * scaleY
        )
        return drawing.transformed(using: transform)
    }

    private func annotationCanvasMetricsURL(for page: Int) -> URL {
        annotationFileURL(for: page).appendingPathExtension("canvas.json")
    }

    /// Shared Notes keep their own coordinate metadata so migrating or saving
    /// personal handwriting cannot change how an older shared drawing is read.
    private func sharedAnnotationCanvasMetricsURL(for page: Int) -> URL? {
        leaderSharedScoreDirectoryURL?.appendingPathComponent("page-\(max(1, page)).canvas.json")
    }

    /// Preserve the shared layer's legacy coordinate metadata before the personal
    /// layer writes its new viewport-based metrics to the historical shared file.
    private func preserveLegacySharedAnnotationMetricsIfNeeded(for page: Int) {
        guard isVisualDocument, !isPagedDocument,
              let sharedMetricsURL = sharedAnnotationCanvasMetricsURL(for: page),
              !FileManager.default.fileExists(atPath: sharedMetricsURL.path) else { return }

        let sharedFiles = [
            sharedNativeDrawingURL(for: page),
            sharedPortableDrawingURL(for: page),
            sharedBackgroundPNGURL(for: page),
            leaderSharedScoreDirectoryURL?.appendingPathComponent("page-\(max(1, page)).png")
        ].compactMap { $0 }
        guard sharedFiles.contains(where: { FileManager.default.fileExists(atPath: $0.path) }),
              let legacyData = try? Data(contentsOf: annotationCanvasMetricsURL(for: page)),
              let legacyMetrics = try? JSONDecoder().decode(AnnotationCanvasMetrics.self, from: legacyData),
              legacyMetrics.viewportBased != true else { return }

        do {
            try FileManager.default.createDirectory(
                at: sharedMetricsURL.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            try legacyData.write(to: sharedMetricsURL, options: .atomic)
        } catch {
            print("Could not preserve legacy shared handwriting metrics: \(error.localizedDescription)")
        }
    }

    /// The annotation frame for a page in the edge-to-edge overlay's coordinate space.
    /// MSCZ uses the actual SVG rectangle, PDF uses its crop box, and image documents
    /// use the full viewer viewport so image transforms cannot move handwriting.
    private func annotationOverlayFrame(for page: Int, viewportSize: CGSize) -> CGRect? {
        if isPagedDocument {
            return annotationPageRects[page]
        }
        if isVisualDocument {
            guard let rect = imageContentRect, rect.width > 0,
                  viewportSize.width > 0, viewportSize.height > 0 else { return nil }
            return CGRect(origin: .zero, size: viewportSize)
        }
        return bridge.scorePageRects[page]
    }

    /// Give each PencilKit view a new identity whenever its renderer-measured page
    /// rectangle changes. SwiftUI can otherwise retain a PKCanvasView across an
    /// orientation/layout transition even though its page-local bounds have changed.
    /// Recreating the view re-applies the unchanged page drawing in the new canvas
    /// geometry, without transforming or rewriting the stored strokes.
    private func annotationCanvasIdentity(for page: Int, rect: CGRect, layer: String) -> String {
        let x = Int((rect.minX * 100).rounded())
        let y = Int((rect.minY * 100).rounded())
        let width = Int((rect.width * 100).rounded())
        let height = Int((rect.height * 100).rounded())
        return "\(layer)-page-\(page)-\(x)-\(y)-\(width)-\(height)"
    }

    private func updateMSCZAnnotationPageLayout(oldRects: [Int: CGRect], newRects: [Int: CGRect]) {
        guard !isPagedDocument, !isVisualDocument else { return }

        // Use the pages that the renderer actually published. In a spread these
        // are an odd/even pair; choosing the first visible page prevents a stale
        // renderedPage value from treating the right-hand even page as the anchor.
        let visiblePages = newRects.keys
            .filter { page in
                guard let rect = newRects[page] else { return false }
                return page > 0 && rect.width > 0 && rect.height > 0
            }
            .sorted()
        guard let firstVisiblePage = visiblePages.first else { return }

        let isSpreadLayout = visiblePages.count > 1 || usesLandscapeSpread
        let layoutPrimaryPage: Int
        if visiblePages.count > 1 {
            layoutPrimaryPage = visiblePages.first(where: { !$0.isMultiple(of: 2) }) ?? firstVisiblePage
        } else {
            // In single-page mode the only published page is authoritative. This
            // also avoids adopting an outdated bridge.renderedPage during rotation.
            layoutPrimaryPage = firstVisiblePage
        }
        guard let newPrimary = newRects[layoutPrimaryPage],
              newPrimary.width > 0, newPrimary.height > 0 else { return }

        // During an orientation change, pageRendered can arrive before the
        // follow-up scorePageLayout message. Until that second message arrives,
        // bridge.scorePageRects may still contain the previous single-page rect
        // for page 2. Do not let activateAnnotationPage/loadSecondaryAnnotationPage
        // treat that stale rect as the new right-hand page's geometry. Wait until
        // the renderer has published both visible SVG page rectangles for the
        // current spread; the next scorePageRects change will retry this method.
        let expectedSecondaryPage = isSpreadLayout && layoutPrimaryPage < bridge.pageCount
            ? layoutPrimaryPage + 1
            : nil
        if let expectedSecondaryPage, newRects[expectedSecondaryPage] == nil {
            return
        }

        if layoutPrimaryPage != annotationPage {
            // The page-transition callback normally saves the outgoing drawings.
            // Keep a defensive save here, using each page's own outgoing frame;
            // never borrow the primary-page size for a different page.
            if annotationPageLoaded {
                // The drawing may already have been mapped into a live page canvas
                // whose size is newer than the last renderer rect snapshot. Persist
                // using the coordinate space the in-memory drawing actually uses.
                let outgoingSize = activeAnnotationCanvasSizes[annotationPage]
                    ?? oldRects[annotationPage]?.size
                    ?? bridge.previousScorePageRects[annotationPage]?.size
                    ?? annotationCanvasSizeInUse
                if outgoingSize.width > 0, outgoingSize.height > 0 {
                    _ = persistDrawing(annotationDrawing, for: annotationPage, canvasSize: outgoingSize)
                    if annotationEraseTarget == .sharedNotes || !sharedAnnotationDrawing.strokes.isEmpty {
                        _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage, canvasSize: outgoingSize)
                    }
                }
                if let outgoingSecondaryPage = secondaryAnnotationPage,
                   let outgoingRect = oldRects[outgoingSecondaryPage] {
                    let outgoingSize = activeAnnotationCanvasSizes[outgoingSecondaryPage] ?? outgoingRect.size
                    _ = persistDrawing(secondaryAnnotationDrawing, for: outgoingSecondaryPage, canvasSize: outgoingSize)
                    if annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
                        _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: outgoingSecondaryPage, canvasSize: outgoingSize)
                    }
                }
            }
            annotationCanvasSizeInUse = newPrimary.size
            annotationCanvasIsPageRectBased = true
            activateAnnotationPage(layoutPrimaryPage)
            loadSecondaryAnnotationPage(for: layoutPrimaryPage, forceSpread: isSpreadLayout)
            bridge.previousScorePageRects = [:]
            return
        }

        if !annotationPageLoaded {
            annotationCanvasSizeInUse = newPrimary.size
            annotationCanvasIsPageRectBased = true
            activateAnnotationPage(layoutPrimaryPage)
            // The right SVG may be published in a later layout callback. The
            // secondary loader is safe to retry because it uses that page's own
            // frame and saved canvas metrics.
            loadSecondaryAnnotationPage(for: layoutPrimaryPage, forceSpread: isSpreadLayout)
            bridge.previousScorePageRects = [:]
            return
        }

        // A page may be remapped only when that same page existed in the previous
        // renderer layout. If it was not visible before (for example, page 2 is
        // introduced as the right page when switching from portrait page 1 to a
        // spread), loadDrawing() has already mapped it from its own saved metrics
        // to the new SVG frame. Using page 1's old size for page 2 would apply a
        // second, incorrect transform and is the source of the Build 106 offset.
        if let oldPrimaryRect = oldRects[layoutPrimaryPage],
           oldPrimaryRect.width > 0, oldPrimaryRect.height > 0,
           oldPrimaryRect.size != newPrimary.size {
            let oldCanvasSize = activeAnnotationCanvasSizes[layoutPrimaryPage] ?? oldPrimaryRect.size
            _ = persistDrawing(annotationDrawing, for: layoutPrimaryPage, canvasSize: oldCanvasSize)
            if annotationEraseTarget == .sharedNotes || !sharedAnnotationDrawing.strokes.isEmpty {
                _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: layoutPrimaryPage, canvasSize: oldCanvasSize)
            }
            // Reload from the page's saved source geometry instead of repeatedly
            // transforming an already-transformed in-memory PKDrawing.
            annotationDrawing = loadDrawing(for: layoutPrimaryPage)
            let shared = loadSharedHandwriting(for: layoutPrimaryPage)
            sharedAnnotationDrawing = shared.drawing
            sharedAnnotationImage = shared.image
            sharedAnnotationDisplayReady = !shared.drawing.strokes.isEmpty || shared.image != nil
        }

        if let secondPage = expectedSecondaryPage,
           let newSecond = newRects[secondPage] {
            if secondaryAnnotationPage == secondPage {
                // Crucially, only use page 2's own previous rectangle. If it was
                // not in oldRects, it was not part of the old layout and must not
                // be scaled from page 1's previous dimensions.
                if let oldSecondRect = oldRects[secondPage],
                   oldSecondRect.width > 0, oldSecondRect.height > 0,
                   oldSecondRect.size != newSecond.size {
                    let oldCanvasSize = activeAnnotationCanvasSizes[secondPage] ?? oldSecondRect.size
                    _ = persistDrawing(secondaryAnnotationDrawing, for: secondPage, canvasSize: oldCanvasSize)
                    if annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
                        _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: secondPage, canvasSize: oldCanvasSize)
                    }
                    secondaryAnnotationDrawing = loadDrawing(for: secondPage)
                    let secondaryShared = loadSharedHandwriting(for: secondPage)
                    secondarySharedAnnotationDrawing = secondaryShared.drawing
                    secondarySharedAnnotationImage = secondaryShared.image
                    secondarySharedAnnotationDisplayReady = !secondaryShared.drawing.strokes.isEmpty || secondaryShared.image != nil
                }
            } else {
                // Load the page-specific drawing directly into its newly published
                // SVG frame. Do not run an extra old-size transform afterwards.
                loadSecondaryAnnotationPage(for: layoutPrimaryPage, forceSpread: true)
            }
        } else if secondaryAnnotationPage != nil {
            // The layout is now single-page or the renderer has not published the
            // facing page yet. The loader persists the outgoing secondary page
            // against its own last-known canvas metrics before clearing it.
            loadSecondaryAnnotationPage(for: layoutPrimaryPage, forceSpread: isSpreadLayout)
        }

        annotationCanvasSizeInUse = newPrimary.size
        annotationCanvasIsPageRectBased = true
        bridge.previousScorePageRects = [:]
    }

    private func updatePictureAnnotationPageLayout(oldRect: CGRect?, newRect: CGRect?) {
        guard isVisualDocument, !isPagedDocument, viewerSize.width > 1, viewerSize.height > 1,
              let newRect, newRect.width > 0, newRect.height > 0 else { return }

        // Image zoom, pan, and rotation change the image rectangle but must not
        // resize or move the handwriting coordinate space. The canvas always spans
        // the full edge-to-edge iPad viewer viewport.
        let newSize = viewerSize
        guard annotationPageLoaded else {
            annotationCanvasSizeInUse = newSize
            annotationCanvasIsPageRectBased = true
            activeAnnotationCanvasSizes[1] = newSize
            activateAnnotationPage(1)
            return
        }

        let oldSize = annotationCanvasSizeInUse
        guard oldSize.width > 0, oldSize.height > 0 else {
            annotationCanvasSizeInUse = newSize
            annotationCanvasIsPageRectBased = true
            activeAnnotationCanvasSizes[annotationPage] = newSize
            return
        }

        // Only a real viewport-size change (for example, device rotation or
        // multitasking resize) remaps annotations. A zoom/pan update leaves the
        // viewport size unchanged and therefore leaves every stroke in place.
        if oldSize != newSize {
            annotationDrawing = remapDrawing(annotationDrawing, from: oldSize, to: newSize)
            sharedAnnotationDrawing = remapDrawing(sharedAnnotationDrawing, from: oldSize, to: newSize)
            secondaryAnnotationDrawing = remapDrawing(secondaryAnnotationDrawing, from: oldSize, to: newSize)
            secondarySharedAnnotationDrawing = remapDrawing(secondarySharedAnnotationDrawing, from: oldSize, to: newSize)
        }
        annotationCanvasSizeInUse = newSize
        annotationCanvasIsPageRectBased = true
        activeAnnotationCanvasSizes[annotationPage] = newSize
        if let secondaryAnnotationPage {
            activeAnnotationCanvasSizes[secondaryAnnotationPage] = newSize
        }
    }

    private func currentAnnotationCanvasSize(for page: Int? = nil) -> CGSize {
        if let page, let rect = annotationOverlayFrame(for: page, viewportSize: viewerSize),
           rect.width > 0, rect.height > 0 {
            return rect.size
        }
        let size = annotationCanvasSize(for: viewerSize)
        if size.width > 0, size.height > 0 { return size }
        return UIScreen.main.bounds.size
    }

    private func drawingMappedToCurrentCanvas(
        _ drawing: PKDrawing,
        page: Int,
        metricsURL: URL? = nil,
        persistViewportMigration: Bool = true
    ) -> PKDrawing {
        guard let targetFrame = annotationOverlayFrame(for: page, viewportSize: viewerSize) else {
            // Renderer bounds are not ready yet. Keep the persisted drawing intact;
            // activation is deferred until the matching rect callback arrives.
            return drawing
        }
        let resolvedMetricsURL = metricsURL ?? annotationCanvasMetricsURL(for: page)
        guard let data = try? Data(contentsOf: resolvedMetricsURL),
              let metrics = try? JSONDecoder().decode(AnnotationCanvasMetrics.self, from: data) else {
            return drawing
        }
        let targetSize = targetFrame.size
        // Keep the live drawing's actual coordinate space separate from the
        // on-disk metrics. Layout remapping can update the in-memory drawing
        // before the saved metrics are rewritten.
        activeAnnotationCanvasSizes[page] = targetSize
        if isVisualDocument && !isPagedDocument && metrics.viewportBased != true {
            let migratedDrawing: PKDrawing
            if metrics.pageRectBased == true {
                // Build 105–123 used an image-width canvas positioned at the
                // image's left edge. Move those local X coordinates into the
                // full viewport once, without scaling with the current image zoom.
                let imageOriginX = imageContentRect?.minX ?? 0
                let verticalScale = targetSize.height / max(1, metrics.size.height)
                let migration = CGAffineTransform(
                    a: 1, b: 0, c: 0, d: verticalScale,
                    tx: imageOriginX, ty: 0
                )
                migratedDrawing = drawing.transformed(using: migration)
            } else {
                // Build 102–104 already stored Picture strokes in the full viewer
                // viewport. Preserve their relative positions when the viewport changes.
                migratedDrawing = remapDrawing(drawing, from: metrics.size, to: targetSize)
            }

            // Persist only the personal layer's one-time migration. Shared Notes
            // retain their own legacy metrics until that layer is edited and saved.
            if persistViewportMigration && resolvedMetricsURL == annotationCanvasMetricsURL(for: page) {
                preserveLegacySharedAnnotationMetricsIfNeeded(for: page)
                do {
                    try migratedDrawing.dataRepresentation().write(
                        to: annotationFileURL(for: page),
                        options: .atomic
                    )
                    let migratedMetrics = try JSONEncoder().encode(AnnotationCanvasMetrics(
                        targetSize,
                        pageRectBased: true,
                        viewportBased: true
                    ))
                    try migratedMetrics.write(to: resolvedMetricsURL, options: .atomic)
                } catch {
                    print("Could not migrate image handwriting coordinates: \(error.localizedDescription)")
                }
            }
            return migratedDrawing
        }

        let sourceRect: CGRect?
        if metrics.pageRectBased != true {
            sourceRect = legacyAnnotationSourceRect(for: page, savedCanvasSize: metrics.size)
        } else {
            sourceRect = nil
        }
        return remapDrawing(drawing, from: metrics.size, to: targetSize, sourceRect: sourceRect)
    }

    /// Converts the old Build 102–104 full-view / half-view canvas coordinates
    /// into the renderer's real page bounds. Picture keeps the old full-height
    /// coordinate system so its already-correct vertical alignment is unchanged.
    private func legacyAnnotationSourceRect(for page: Int, savedCanvasSize: CGSize) -> CGRect? {
        if isPagedDocument {
            return fittedPageRect(pageSize: annotationPageSizes[page], in: savedCanvasSize)
        }
        if isVisualDocument {
            guard let imageRect = imageContentRect,
                  imageRect.width > 0 else { return nil }
            // Picture Viewer deliberately retains the full-height drawing space.
            // Crop only the horizontal letterbox area so Y remains unchanged.
            return CGRect(x: imageRect.minX, y: 0,
                          width: imageRect.width, height: savedCanvasSize.height)
        }
        guard let pageRect = bridge.scorePageRects[page], pageRect.width > 0, pageRect.height > 0 else {
            return nil
        }
        // Build 102–104 stored MSCZ strokes in the page slot (one full-width or
        // one half-width canvas). Reconstruct the old SVG bounds using the native
        // viewer's actual CSS geometry: 10 pt outer side padding, 10 pt spread gap,
        // and 20 pt bottom inset. This is more accurate than fitting to the raw slot.
        return fittedMSCZPageRect(page: page, pageSize: pageRect.size, in: savedCanvasSize)
    }

    @discardableResult
    private func persistDrawing(_ drawing: PKDrawing, for page: Int, canvasSize: CGSize? = nil) -> Bool {
        do {
            try FileManager.default.createDirectory(at: annotationDirectoryURL, withIntermediateDirectories: true)
            let destination = annotationFileURL(for: page)
            try drawing.dataRepresentation().write(to: destination, options: .atomic)
            let resolvedSize = canvasSize
                ?? activeAnnotationCanvasSizes[page]
                ?? annotationOverlayFrame(for: page, viewportSize: viewerSize)?.size
                ?? bridge.previousScorePageRects[page]?.size
                ?? currentAnnotationCanvasSize(for: page)
            activeAnnotationCanvasSizes[page] = resolvedSize
            preserveLegacySharedAnnotationMetricsIfNeeded(for: page)
            let metrics = try JSONEncoder().encode(AnnotationCanvasMetrics(
                resolvedSize,
                pageRectBased: isPagedDocument || annotationCanvasIsPageRectBased || annotationOverlayFrame(for: page, viewportSize: viewerSize) != nil,
                viewportBased: isVisualDocument && !isPagedDocument ? true : nil
            ))
            try metrics.write(to: annotationCanvasMetricsURL(for: page), options: .atomic)
            registerAnnotationMetadata(for: page, fileURL: destination, layer: .personal)
            return true
        } catch {
            print("Could not save handwriting: \(error.localizedDescription)")
            return false
        }
    }

    private func refreshSecondaryAnnotationPage() {
        loadSecondaryAnnotationPage(for: annotationPage)
    }

    private func storedAnnotationCanvasSize(for page: Int) -> CGSize? {
        guard let data = try? Data(contentsOf: annotationCanvasMetricsURL(for: page)),
              let metrics = try? JSONDecoder().decode(AnnotationCanvasMetrics.self, from: data),
              metrics.size.width > 0, metrics.size.height > 0 else { return nil }
        return metrics.size
    }

    private func loadSecondaryAnnotationPage(for primaryPage: Int, forceSpread: Bool? = nil) {
        let shouldShowSpread = forceSpread ?? usesLandscapeSpread
        let targetPage = shouldShowSpread && primaryPage < bridge.pageCount ? primaryPage + 1 : nil
        if let targetPage,
           annotationOverlayFrame(for: targetPage, viewportSize: viewerSize) == nil {
            // Do not load a second-page drawing into the old half-screen slot before
            // its SVG/PDF page rectangle is available. Leave the page unresolved so
            // the next renderer-layout callback can load it in the correct basis.
            if let previousPage = secondaryAnnotationPage {
                // The new layout has not published this page's frame yet. Use
                // that page's own last-known canvas metrics rather than falling
                // back to the primary page's size while the right SVG is pending.
                let outgoingSize = activeAnnotationCanvasSizes[previousPage]
                    ?? annotationOverlayFrame(for: previousPage, viewportSize: viewerSize)?.size
                    ?? bridge.previousScorePageRects[previousPage]?.size
                    ?? storedAnnotationCanvasSize(for: previousPage)
                if let outgoingSize, outgoingSize.width > 0, outgoingSize.height > 0 {
                    _ = persistDrawing(secondaryAnnotationDrawing, for: previousPage, canvasSize: outgoingSize)
                    if annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
                        _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: previousPage, canvasSize: outgoingSize)
                    }
                }
            }
            secondaryAnnotationPage = nil
            secondaryAnnotationDrawing = PKDrawing()
            secondarySharedAnnotationDrawing = PKDrawing()
            secondarySharedAnnotationImage = nil
            secondarySharedAnnotationDisplayReady = false
            secondaryAnnotationNeedsPDFMapping = false
            return
        }
        guard targetPage != secondaryAnnotationPage else { return }

        if let previousPage = secondaryAnnotationPage {
            // A secondary page can disappear from the new renderer layout before
            // SwiftUI asks us to unload it. Prefer that page's last saved metrics
            // over the generic primary/full-screen fallback, so its current strokes
            // are never tagged with the wrong canvas dimensions.
            let outgoingSize = activeAnnotationCanvasSizes[previousPage]
                ?? annotationOverlayFrame(for: previousPage, viewportSize: viewerSize)?.size
                ?? bridge.previousScorePageRects[previousPage]?.size
                ?? storedAnnotationCanvasSize(for: previousPage)
            if let outgoingSize, outgoingSize.width > 0, outgoingSize.height > 0 {
                _ = persistDrawing(secondaryAnnotationDrawing, for: previousPage, canvasSize: outgoingSize)
                if annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
                    _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: previousPage, canvasSize: outgoingSize)
                }
            }
        }

        secondaryMyNotesUndoManager?.removeAllActions()
        secondarySharedNotesUndoManager?.removeAllActions()
        secondaryMyNotesCanUndo = false
        secondaryMyNotesCanRedo = false
        secondarySharedNotesCanUndo = false
        secondarySharedNotesCanRedo = false
        activeAnnotationCanvasSide = 0
        secondaryAnnotationPage = targetPage
        secondaryAnnotationNeedsPDFMapping = isPagedDocument
            && (targetPage.map { annotationPageRects[$0] == nil } ?? false)

        guard let targetPage else {
            secondaryAnnotationNeedsPDFMapping = false
            secondaryAnnotationDrawing = PKDrawing()
            secondarySharedAnnotationDrawing = PKDrawing()
            secondarySharedAnnotationImage = nil
            secondarySharedAnnotationDisplayReady = false
            return
        }

        secondaryAnnotationDrawing = loadDrawing(for: targetPage)
        let shared = loadSharedHandwriting(for: targetPage)
        secondarySharedAnnotationDrawing = shared.drawing
        secondarySharedAnnotationImage = shared.image
        secondarySharedAnnotationDisplayReady = !shared.drawing.strokes.isEmpty || shared.image != nil
    }

    private func prepareAnnotationPageTransition() {
        // Preserve the outgoing shared layer until the renderer tells us which page
        // is entering. It remains aligned with the outgoing score while the swipe is
        // being resolved, instead of disappearing as soon as the gesture begins.
        guard annotationPageDisplayReady || annotationPageLoaded else { return }
        if annotationPageLoaded {
            _ = persistDrawing(annotationDrawing, for: annotationPage)
            if let page = secondaryAnnotationPage {
                _ = persistDrawing(secondaryAnnotationDrawing, for: page)
            }
        }
        if annotationEraseTarget == .sharedNotes || !sharedAnnotationDrawing.strokes.isEmpty {
            _ = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage)
        }
        if let page = secondaryAnnotationPage,
           annotationEraseTarget == .sharedNotes || !secondarySharedAnnotationDrawing.strokes.isEmpty {
            _ = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: page)
        }
        outgoingSharedAnnotationDrawing = sharedAnnotationDrawing
        outgoingSharedAnnotationImage = sharedAnnotationImage
        outgoingSecondarySharedAnnotationDrawing = secondarySharedAnnotationDrawing
        outgoingSecondarySharedAnnotationImage = secondarySharedAnnotationImage
        sharedPageTransitionIsActive = false
        sharedPageTransitionHasStarted = false
        sharedPageTransitionTargetPage = nil
        annotationDrawing = PKDrawing()
        secondaryAnnotationDrawing = PKDrawing()
        secondaryAnnotationPage = nil
        secondaryAnnotationNeedsPDFMapping = false
        secondarySharedAnnotationDrawing = PKDrawing()
        secondarySharedAnnotationImage = nil
        secondarySharedAnnotationDisplayReady = false
        annotationPageLoaded = false
        annotationPageDisplayReady = false
    }

    private func prepareSharedPageTransition(to requestedPage: Int, direction: Int, duration: Double) {
        let targetPage = max(1, requestedPage)
        if sharedPageTransitionTargetPage != nil && sharedPageTransitionTargetPage == targetPage {
            return
        }
        if sharedPageTransitionTargetPage == nil {
            // MSCZ reports its target on pageWillChange; PDFKit reports it only
            // when the committed slide has a concrete destination page.
            outgoingSharedAnnotationDrawing = sharedAnnotationDrawing
            outgoingSharedAnnotationImage = sharedAnnotationImage
        }
        let incoming = loadSharedHandwriting(for: targetPage)
        sharedAnnotationDrawing = incoming.drawing
        sharedAnnotationImage = incoming.image
        sharedAnnotationDisplayReady = !incoming.drawing.strokes.isEmpty || incoming.image != nil
        loadSecondaryAnnotationPage(for: targetPage)
        if let secondPage = secondaryAnnotationPage {
            let secondary = loadSharedHandwriting(for: secondPage)
            secondarySharedAnnotationDrawing = secondary.drawing
            secondarySharedAnnotationImage = secondary.image
            secondarySharedAnnotationDisplayReady = !secondary.drawing.strokes.isEmpty || secondary.image != nil
        }
        sharedPageTransitionDirection = direction >= 0 ? 1 : -1
        sharedPageTransitionDuration = max(0.1, min(1.0, duration))
        sharedPageTransitionTargetPage = targetPage
        sharedPageTransitionHasStarted = false
        sharedPageTransitionIsActive = true
    }

    private func startSharedPageTransition() {
        guard sharedPageTransitionIsActive else { return }
        // Both the score renderer and this native overlay start on their transition
        // callbacks. The curve/duration mirror the MSCZ CSS slide or PDFKit slide.
        sharedPageTransitionHasStarted = true
    }

    private func activateAnnotationPage(_ requestedPage: Int) {
        let targetPage = max(1, requestedPage)
        if annotationOverlayFrame(for: targetPage, viewportSize: viewerSize) == nil {
            annotationPage = targetPage
            annotationPageLoaded = false
            annotationPageDisplayReady = false
            return
        }
        // The renderer publishes the new page after its slide is complete. If the
        // shared overlay was animated alongside it, keep the incoming layer and
        // simply remove the outgoing snapshot; otherwise load it as normal.
        annotationPage = targetPage
        annotationDrawing = loadDrawing(for: targetPage)
        if let pageRect = annotationOverlayFrame(for: targetPage, viewportSize: viewerSize) {
            annotationCanvasSizeInUse = pageRect.size
            annotationCanvasIsPageRectBased = true
        }
        loadSecondaryAnnotationPage(for: targetPage)
        if sharedPageTransitionIsActive && sharedPageTransitionTargetPage == targetPage {
            let incomingShared = loadSharedHandwriting(for: targetPage)
            sharedAnnotationDrawing = incomingShared.drawing
            sharedAnnotationImage = incomingShared.image
            sharedAnnotationDisplayReady = !incomingShared.drawing.strokes.isEmpty || incomingShared.image != nil
            if let secondPage = secondaryAnnotationPage {
                let secondShared = loadSharedHandwriting(for: secondPage)
                secondarySharedAnnotationDrawing = secondShared.drawing
                secondarySharedAnnotationImage = secondShared.image
                secondarySharedAnnotationDisplayReady = !secondShared.drawing.strokes.isEmpty || secondShared.image != nil
            }
            sharedPageTransitionIsActive = false
            sharedPageTransitionHasStarted = false
            sharedPageTransitionTargetPage = nil
            outgoingSharedAnnotationDrawing = PKDrawing()
            outgoingSharedAnnotationImage = nil
            outgoingSecondarySharedAnnotationDrawing = PKDrawing()
            outgoingSecondarySharedAnnotationImage = nil
        } else {
            let shared = loadSharedHandwriting(for: targetPage)
            sharedAnnotationDrawing = shared.drawing
            sharedAnnotationImage = shared.image
            sharedAnnotationDisplayReady = !shared.drawing.strokes.isEmpty || shared.image != nil
            sharedPageTransitionIsActive = false
            sharedPageTransitionHasStarted = false
            sharedPageTransitionTargetPage = nil
            outgoingSharedAnnotationDrawing = PKDrawing()
            outgoingSharedAnnotationImage = nil
            outgoingSecondarySharedAnnotationDrawing = PKDrawing()
            outgoingSecondarySharedAnnotationImage = nil
            if let secondPage = secondaryAnnotationPage {
                let secondary = loadSharedHandwriting(for: secondPage)
                secondarySharedAnnotationDrawing = secondary.drawing
                secondarySharedAnnotationImage = secondary.image
                secondarySharedAnnotationDisplayReady = !secondary.drawing.strokes.isEmpty || secondary.image != nil
            }
        }
        annotationPageLoaded = true
        annotationPageDisplayReady = true
    }

    private func saveAnnotationDrawing(showToast: Bool) {
        if annotationEraseTarget == .sharedNotes {
            var saved = persistSharedAnnotationDrawing(sharedAnnotationDrawing, for: annotationPage)
            if let page = secondaryAnnotationPage {
                saved = persistSharedAnnotationDrawing(secondarySharedAnnotationDrawing, for: page) && saved
            }
            if !saved {
                annotationSaveAlertTitle = "Could Not Save Shared Handwriting"
                annotationSaveAlertMessage = "The shared handwriting could not be saved. Please check the app's available storage and try again."
                showingSavedAlert = true
            }
            guard showToast, saved else { return }
            showHandwritingSavedToast = true
            return
        }
        // A page transition temporarily clears the canvas. Never persist that
        // temporary empty drawing over the page's already-saved annotation.
        guard annotationPageLoaded else { return }
        var saved = persistDrawing(annotationDrawing, for: annotationPage)
        if let page = secondaryAnnotationPage {
            saved = persistDrawing(secondaryAnnotationDrawing, for: page) && saved
        }
        guard saved else {
            annotationSaveAlertTitle = "Could Not Save Handwriting"
            annotationSaveAlertMessage = "The handwriting could not be saved. Please check the app's available storage and try again."
            showingSavedAlert = true
            return
        }
        guard showToast else { return }
        handwritingSavedToastTask?.cancel()
        withAnimation(.easeIn(duration: 0.12)) {
            showHandwritingSavedToast = true
        }
        let task = DispatchWorkItem {
            withAnimation(.easeOut(duration: 0.16)) {
                showHandwritingSavedToast = false
            }
        }
        handwritingSavedToastTask = task
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0, execute: task)
    }

    private func clearSharedAnnotationPage() {
        let pagesToClear = [annotationPage] + (secondaryAnnotationPage.map { [$0] } ?? [])
        for page in pagesToClear {
            if let nativeURL = sharedNativeDrawingURL(for: page) { try? FileManager.default.removeItem(at: nativeURL) }
            if let portableURL = sharedPortableDrawingURL(for: page) { try? FileManager.default.removeItem(at: portableURL) }
            if let directory = leaderSharedScoreDirectoryURL {
                try? FileManager.default.removeItem(at: directory.appendingPathComponent("page-\(max(1, page)).png"))
                try? FileManager.default.removeItem(at: directory.appendingPathComponent("page-\(max(1, page)).background.png"))
            }
            preparedSharedHandwritingPages.removeValue(forKey: page)
        }
        sharedAnnotationDrawing = PKDrawing()
        sharedAnnotationImage = nil
        sharedAnnotationDisplayReady = false
        secondarySharedAnnotationDrawing = PKDrawing()
        secondarySharedAnnotationImage = nil
        secondarySharedAnnotationDisplayReady = false
        sharedNotesUndoManager?.removeAllActions()
        secondarySharedNotesUndoManager?.removeAllActions()
        secondarySharedNotesCanUndo = false
        secondarySharedNotesCanRedo = false
        sharedNotesCanUndo = false
        sharedNotesCanRedo = false
        annotationEraseTarget = .myNotes
    }

    private func clearAllAnnotationDrawings() {
        // Clear only the currently displayed page. Other pages retain their saved handwriting.
        let page = max(1, bridge.currentPage)
        let empty = PKDrawing()
        annotationDrawings[page] = empty
        annotationDrawing = empty
        myNotesUndoManager?.removeAllActions()
        myNotesCanUndo = false
        myNotesCanRedo = false

        if !persistDrawing(empty, for: page) {
            annotationSaveAlertTitle = "Could Not Clear Handwriting"
            annotationSaveAlertMessage = "The handwriting on this page could not be cleared. Please try again."
            showingSavedAlert = true
        }
    }

    private func setTempoForCurrentDocument(_ bpm: Int) {
        if isVisualDocument {
            nativeMetronome.setTempo(bpm)
        } else {
            bridge.run("window.nativeViewer?.setTempoBpm(\(bpm));")
        }
    }

    private var tempoPopover: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 8) {
                HStack(spacing: 8) {
                    Text("♩")
                        .font(.system(size: 30, weight: .regular, design: .serif))
                    Text("=")
                    Text("\(Int(bridge.tempoBpm.rounded()))")
                        .monospacedDigit()
                        .fontWeight(.semibold)
                }
                .font(.title3)

                Spacer(minLength: 12)

                Button {
                    bridge.tempoBpm = bridge.originalTempoBpm
                } label: {
                    Image(systemName: "arrow.counterclockwise")
                        .font(.system(size: 17, weight: .medium))
                        .frame(width: 34, height: 34)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(bridge.originalTempoBpm <= 0 || abs(bridge.tempoBpm - bridge.originalTempoBpm) < 0.5)
                .accessibilityLabel("Reset tempo to original")
            }

            Slider(value: $bridge.tempoBpm, in: bridge.tempoRange, step: 1)
                .onChange(of: bridge.tempoBpm) { _, value in
                    setTempoForCurrentDocument(Int(value.rounded()))
                }
        }
        .padding(18)
        .frame(width: 250)
        .presentationCompactAdaptation(.popover)
    }

    private var goToBarPopover: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Go to bar:")
                .font(.headline)
            TextField("Bar Number", text: $barInput)
                .keyboardType(.numberPad)
                .textFieldStyle(.roundedBorder)
                .focused($isBarInputFocused)
            HStack {
                Spacer()
                Button {
                    if bridge.isPlaying {
                        bridge.run("window.nativeViewer?.play();")
                    } else {
                        let requested = max(1, Int(barInput.trimmingCharacters(in: .whitespacesAndNewlines)) ?? bridge.currentBar)
                        let target = bridge.maximumBar > 0 ? min(requested, bridge.maximumBar) : requested
                        bridge.run("window.nativeViewer?.goToBar(\(target)); window.nativeViewer?.play();")
                        bridge.currentBar = target
                        barInput = String(target)
                    }
                    isBarInputFocused = false
                    showBarPopover = false
                } label: {
                    Image(systemName: bridge.isPlaying ? "pause.fill" : "play.fill")
                        .font(.system(size: 19, weight: .semibold))
                        .foregroundStyle(Color.black)
                        .frame(width: 42, height: 42)
                        .background(Color.white, in: Circle())
                        .overlay(Circle().stroke(Color.black.opacity(0.22), lineWidth: 1))
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Play from selected bar")
            }
        }
        .padding(16)
        .frame(width: 230)
        .presentationCompactAdaptation(.popover)
    }
}

private enum AnnotationTool { case pen, highlighter, eraser }
private enum AnnotationEraseTarget: Hashable { case myNotes, sharedNotes }
private enum AnnotationEraserMode: Hashable { case wholeStroke, area }
private enum AnnotationPalette {
    // RGB values sampled from the centres of the 16 circles in the supplied reference.
    static let colours: [Color] = [
        Color(red: 0.0 / 255.0, green: 0.0 / 255.0, blue: 0.0 / 255.0),
        Color(red: 99.0 / 255.0, green: 99.0 / 255.0, blue: 99.0 / 255.0),
        Color(red: 155.0 / 255.0, green: 155.0 / 255.0, blue: 155.0 / 255.0),
        Color(red: 210.0 / 255.0, green: 210.0 / 255.0, blue: 210.0 / 255.0),
        Color(red: 252.0 / 255.0, green: 252.0 / 255.0, blue: 252.0 / 255.0),
        Color(red: 119.0 / 255.0, green: 41.0 / 255.0, blue: 134.0 / 255.0),
        Color(red: 192.0 / 255.0, green: 40.0 / 255.0, blue: 27.0 / 255.0),
        Color(red: 227.0 / 255.0, green: 95.0 / 255.0, blue: 89.0 / 255.0),
        Color(red: 240.0 / 255.0, green: 156.0 / 255.0, blue: 153.0 / 255.0),
        Color(red: 232.0 / 255.0, green: 158.0 / 255.0, blue: 66.0 / 255.0),
        Color(red: 52.0 / 255.0, green: 120.0 / 255.0, blue: 246.0 / 255.0),
        Color(red: 28.0 / 255.0, green: 69.0 / 255.0, blue: 138.0 / 255.0),
        Color(red: 49.0 / 255.0, green: 113.0 / 255.0, blue: 87.0 / 255.0),
        Color(red: 142.0 / 255.0, green: 196.0 / 255.0, blue: 79.0 / 255.0),
        Color(red: 253.0 / 255.0, green: 254.0 / 255.0, blue: 149.0 / 255.0),
        Color(red: 28.0 / 255.0, green: 70.0 / 255.0, blue: 14.0 / 255.0)
    ]
    // Pen's four editable quick-colour slots map into the 16-colour palette.
    static let defaultQuickColorIndices = [10, 6, 0, 15]

    // Build 77's original four Highlighter colours, kept separate from Pen.
    static let highlighterColors: [Color] = [.yellow, .green, .blue, .red]
}

private final class FixedScalePDFView: PDFView {
    var onDisplayModeChanged: (() -> Void)?
    var onLayoutChanged: (() -> Void)?
    private var lastAppliedTwoPageMode: Bool?
    private var isUpdatingDisplayMode = false

    override func layoutSubviews() {
        super.layoutSubviews()
        updateDisplayModeForOrientation()
        lockZoomToFit()
        disableInternalPagingGestures(in: self)
        onLayoutChanged?()
    }

    private func updateDisplayModeForOrientation() {
        guard !isUpdatingDisplayMode, let document, document.pageCount > 1,
              bounds.width > 1, bounds.height > 1 else { return }
        let shouldUseTwoPages = bounds.width > bounds.height
        let currentlyTwoPages = displayMode == .twoUp
        guard lastAppliedTwoPageMode != shouldUseTwoPages || currentlyTwoPages != shouldUseTwoPages else { return }

        isUpdatingDisplayMode = true
        let currentIndex = currentPage.flatMap { document.index(for: $0) } ?? 0
        let normalizedIndex = (shouldUseTwoPages || currentlyTwoPages) ? (currentIndex / 2) * 2 : currentIndex
        displayMode = shouldUseTwoPages ? .twoUp : .singlePage
        displaysAsBook = false
        lastAppliedTwoPageMode = shouldUseTwoPages
        if let page = document.page(at: min(max(0, normalizedIndex), document.pageCount - 1)) {
            go(to: page)
        }
        isUpdatingDisplayMode = false
        DispatchQueue.main.async { [weak self] in self?.onDisplayModeChanged?() }
    }

    func lockZoomToFit() {
        let fitScale = scaleFactorForSizeToFit
        guard fitScale.isFinite, fitScale > 0 else { return }
        autoScales = false
        minScaleFactor = fitScale
        maxScaleFactor = fitScale
        if abs(scaleFactor - fitScale) > 0.001 { scaleFactor = fitScale }
        disablePinchRecognizers(in: self)
    }

    private func disablePinchRecognizers(in view: UIView) {
        view.gestureRecognizers?.forEach { recognizer in
            if recognizer is UIPinchGestureRecognizer { recognizer.isEnabled = false }
        }
        view.subviews.forEach { disablePinchRecognizers(in: $0) }
    }

    // PDFKit's built-in page controller tracks the finger continuously. We use a
    // discrete threshold swipe instead, so disable only its internal pan/swipe
    // recognizers; the coordinator's recognizer is attached to this root view.
    private func disableInternalPagingGestures(in view: UIView) {
        for child in view.subviews {
            child.gestureRecognizers?.forEach { recognizer in
                if recognizer is UIPanGestureRecognizer || recognizer is UISwipeGestureRecognizer {
                    recognizer.isEnabled = false
                }
            }
            disableInternalPagingGestures(in: child)
        }
    }
}

/// Captures standard HID keyboard commands emitted by paired Bluetooth pedals
/// and page-turn remotes. It does not scan for, pair, or manage Bluetooth devices.
private struct BluetoothPageTurnerKeyCapture: UIViewRepresentable {
    let isEnabled: Bool
    let onNextPage: () -> Void
    let onPreviousPage: () -> Void

    func makeUIView(context: Context) -> KeyCaptureView {
        let view = KeyCaptureView()
        view.onNextPage = onNextPage
        view.onPreviousPage = onPreviousPage
        view.isEnabled = isEnabled
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: KeyCaptureView, context: Context) {
        uiView.onNextPage = onNextPage
        uiView.onPreviousPage = onPreviousPage
        if uiView.isEnabled != isEnabled {
            uiView.isEnabled = isEnabled
        }
    }

    final class KeyCaptureView: UIView {
        var onNextPage: (() -> Void)?
        var onPreviousPage: (() -> Void)?
        var isEnabled = false {
            didSet {
                guard oldValue != isEnabled else { return }
                updateFirstResponderState()
            }
        }

        override var canBecomeFirstResponder: Bool { isEnabled }

        // Read the physical HID usage directly instead of relying only on
        // UIKeyCommand. Some Bluetooth pedals expose arrow keys as raw HID
        // presses that never reach the key-command matching path.
        override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
            guard isEnabled else {
                super.pressesBegan(presses, with: event)
                return
            }

            var handledAny = false
            for press in presses {
                guard let key = press.key else { continue }
                switch key.keyCode {
                case .keyboardRightArrow, .keyboardDownArrow, .keyboardPageDown:
                    onNextPage?()
                    handledAny = true
                case .keyboardLeftArrow, .keyboardUpArrow, .keyboardPageUp,
                     .keyboardReturn, .keyboardReturnOrEnter:
                    onPreviousPage?()
                    handledAny = true
                case .keyboardSpacebar:
                    onNextPage?()
                    handledAny = true
                default:
                    // Some foot pedals expose the numeric keypad Enter usage
                    // (HID 0x58) rather than the standard Return usage.
                    // A few remotes also report Enter/Space as characters.
                    if key.keyCode.rawValue == 0x58
                        || key.charactersIgnoringModifiers == "\r"
                        || key.charactersIgnoringModifiers == "\n" {
                        onPreviousPage?()
                        handledAny = true
                    } else if key.charactersIgnoringModifiers == " " {
                        onNextPage?()
                        handledAny = true
                    }
                }
            }

            if !handledAny {
                super.pressesBegan(presses, with: event)
            }
        }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            updateFirstResponderState()
        }

        private func updateFirstResponderState() {
            guard window != nil else { return }
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                if self.isEnabled {
                    if !self.isFirstResponder { _ = self.becomeFirstResponder() }
                } else if self.isFirstResponder {
                    _ = self.resignFirstResponder()
                }
            }
        }

    }
}

private struct PagedDocumentView: UIViewRepresentable {
    let fileURL: URL
    var initialPage: Int = 1
    var pageTurnRequestID: Int = 0
    var pageTurnDirection: Int = 1
    var onSetlistBoundary: ((Int) -> Void)? = nil
    let onPageWillChange: () -> Void
    let onPageTransitionTarget: (Int, Int) -> Void
    let onPageTransitionStarted: () -> Void
    let onPageRendered: (Int, Int, Int) -> Void
    let onPageLayoutChanged: ([Int: CGRect], [Int: CGSize]) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(
            onPageWillChange: onPageWillChange,
            onPageTransitionTarget: onPageTransitionTarget,
            onPageTransitionStarted: onPageTransitionStarted,
            onPageRendered: onPageRendered,
            onPageLayoutChanged: onPageLayoutChanged,
            onSetlistBoundary: onSetlistBoundary
        )
    }

    func makeUIView(context: Context) -> PDFView {
        let pdfView = FixedScalePDFView(frame: .zero)
        pdfView.autoScales = true
        pdfView.displayMode = .singlePage
        pdfView.displayDirection = .horizontal
        pdfView.displaysAsBook = false
        // Do not use PDFKit's interactive UIPageViewController gesture. Page turns
        // are committed after a fixed horizontal distance and animated as a slide.
        pdfView.usePageViewController(false, withViewOptions: nil)
        pdfView.backgroundColor = UIColor(red: 242.0 / 255.0, green: 243.0 / 255.0, blue: 245.0 / 255.0, alpha: 1.0)
        pdfView.displaysPageBreaks = false
        context.coordinator.attach(to: pdfView)
        pdfView.onDisplayModeChanged = { [weak pdfView, weak coordinator = context.coordinator] in
            guard let pdfView else { return }
            coordinator?.displayModeDidChange(for: pdfView)
        }
        pdfView.onLayoutChanged = { [weak pdfView, weak coordinator = context.coordinator] in
            guard let pdfView else { return }
            coordinator?.publishPageLayout(for: pdfView)
        }
        if let document = makeDocument() {
            pdfView.document = document
            let requestedPage = initialPage == Int.max ? document.pageCount : initialPage
            let pageNumber = max(1, min(max(1, requestedPage), document.pageCount))
            if let initialPDFPage = document.page(at: pageNumber - 1) {
                pdfView.go(to: initialPDFPage)
            }
            pdfView.lockZoomToFit()
            DispatchQueue.main.async {
                context.coordinator.publishPage(for: pdfView)
            }
        }
        return pdfView
    }

    func updateUIView(_ uiView: PDFView, context: Context) {
        (uiView as? FixedScalePDFView)?.lockZoomToFit()
        context.coordinator.onSetlistBoundary = onSetlistBoundary
        context.coordinator.onPageLayoutChanged = onPageLayoutChanged
        context.coordinator.publishPageLayout(for: uiView)
        if context.coordinator.lastPageTurnRequestID != pageTurnRequestID {
            context.coordinator.lastPageTurnRequestID = pageTurnRequestID
            let coordinator = context.coordinator
            let direction = pageTurnDirection
            DispatchQueue.main.async {
                coordinator.turnPage(direction: direction)
            }
        }
    }

    private func makeDocument() -> PDFDocument? {
        let ext = fileURL.pathExtension.lowercased()
        if ext == "pdf" { return PDFDocument(url: fileURL) }
        guard let source = CGImageSourceCreateWithURL(fileURL as CFURL, nil) else { return nil }
        let pageCount = CGImageSourceGetCount(source)
        guard pageCount > 0 else { return nil }
        let format = UIGraphicsPDFRendererFormat()
        let renderer = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 612, height: 792), format: format)
        let data = renderer.pdfData { context in
            for index in 0..<pageCount {
                guard let image = CGImageSourceCreateImageAtIndex(source, index, nil) else { continue }
                let size = CGSize(width: image.width, height: image.height)
                let pageRect = CGRect(origin: .zero, size: size)
                context.beginPage(withBounds: pageRect, pageInfo: [:])
                UIImage(cgImage: image).draw(in: pageRect)
            }
        }
        let destination = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString)-tiff-pages.pdf")
        do { try data.write(to: destination, options: .atomic) } catch { return nil }
        return PDFDocument(url: destination)
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        let onPageWillChange: () -> Void
        let onPageTransitionTarget: (Int, Int) -> Void
        let onPageTransitionStarted: () -> Void
        let onPageRendered: (Int, Int, Int) -> Void
        var onPageLayoutChanged: ([Int: CGRect], [Int: CGSize]) -> Void
        var onSetlistBoundary: ((Int) -> Void)?
        var lastPageTurnRequestID = 0
        weak var pdfView: PDFView?
        weak var pagePanGesture: UIPanGestureRecognizer?
        private var isTransitioning = false
        // The outgoing annotation canvas is saved/cleared only after a valid page
        // turn is committed, not when the user's finger first touches the screen.
        private var didNotifyPageWillChange = false
        private var customPanIsActive = false
        private var isAnimatingProgrammaticPage = false
        private var panStartedAt = Date.distantPast
        private var lastPublishedPageIndex: Int?
        private var pendingTargetPageIndex: Int?
        private var stablePageSamples = 0
        private var settleWorkItem: DispatchWorkItem?
        private var settleStartedAt = Date.distantPast

        init(
            onPageWillChange: @escaping () -> Void,
            onPageTransitionTarget: @escaping (Int, Int) -> Void,
            onPageTransitionStarted: @escaping () -> Void,
            onPageRendered: @escaping (Int, Int, Int) -> Void,
            onPageLayoutChanged: @escaping ([Int: CGRect], [Int: CGSize]) -> Void,
            onSetlistBoundary: ((Int) -> Void)?
        ) {
            self.onPageWillChange = onPageWillChange
            self.onPageTransitionTarget = onPageTransitionTarget
            self.onPageTransitionStarted = onPageTransitionStarted
            self.onPageRendered = onPageRendered
            self.onPageLayoutChanged = onPageLayoutChanged
            self.onSetlistBoundary = onSetlistBoundary
        }

        func displayModeDidChange(for view: PDFView) {
            // PDFKit may keep the same current page when a second page becomes
            // visible. Force a save/reload even when the spread's first page did
            // not change, so existing PencilKit strokes are never overwritten.
            settleWorkItem?.cancel()
            customPanIsActive = false
            isTransitioning = false
            pendingTargetPageIndex = nil
            didNotifyPageWillChange = false
            notifyPageWillChangeIfNeeded()
            publishPage(for: view, force: true)
            didNotifyPageWillChange = false
        }

        func attach(to view: PDFView) {
            pdfView = view
            NotificationCenter.default.addObserver(self, selector: #selector(pageChanged), name: .PDFViewPageChanged, object: view)

            // Disable PDFView's own root-level pan/swipe gestures before attaching
            // our discrete threshold recognizer. Descendant gestures are disabled
            // by FixedScalePDFView during layout.
            view.gestureRecognizers?.forEach { recognizer in
                if recognizer is UIPanGestureRecognizer || recognizer is UISwipeGestureRecognizer {
                    recognizer.isEnabled = false
                }
            }

            let pan = UIPanGestureRecognizer(target: self, action: #selector(handlePagePan(_:)))
            pan.delegate = self
            pan.cancelsTouchesInView = false
            pan.delaysTouchesBegan = false
            pan.maximumNumberOfTouches = 1
            view.addGestureRecognizer(pan)
            pagePanGesture = pan
        }

        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard gestureRecognizer === pagePanGesture,
                  let pan = gestureRecognizer as? UIPanGestureRecognizer,
                  let pdfView else { return true }
            let velocity = pan.velocity(in: pdfView)
            return abs(velocity.x) > abs(velocity.y) * 1.15
        }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                               shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool {
            false
        }

        @objc private func handlePagePan(_ gesture: UIPanGestureRecognizer) {
            guard let pdfView else { return }
            switch gesture.state {
            case .began:
                customPanIsActive = true
                panStartedAt = Date()
                pendingTargetPageIndex = nil
                settleWorkItem?.cancel()
                beginPageTransition()

            case .ended:
                customPanIsActive = false
                let translation = gesture.translation(in: pdfView)
                let elapsed = Date().timeIntervalSince(panStartedAt)
                let isHorizontal = abs(translation.x) > abs(translation.y) * 1.25
                // Same threshold as the stable Build 32 MSCZ swipe: the page never
                // follows a slow finger; reaching 52pt commits a complete page slide.
                if abs(translation.x) >= 52, isHorizontal, elapsed <= 1.1 {
                    let direction = translation.x < 0 ? 1 : -1
                    let current = currentPageIndex() ?? 0
                    animatePageTurn(to: current + direction * pageStep, direction: direction)
                } else {
                    restoreCurrentPageAfterCancelledSwipe()
                }

            case .cancelled, .failed:
                customPanIsActive = false
                restoreCurrentPageAfterCancelledSwipe()

            default:
                break
            }
        }

        @objc func pageChanged() {
            guard !isAnimatingProgrammaticPage,
                  let currentIndex = currentPageIndex(),
                  lastPublishedPageIndex != nil,
                  currentIndex != lastPublishedPageIndex else { return }
            beginPageTransition()
            // PDFKit-driven page changes do not pass through animatePageTurn().
            // Clear the outgoing annotation as soon as PDFKit commits that change.
            notifyPageWillChangeIfNeeded()
            pendingTargetPageIndex = currentIndex
            if !customPanIsActive { waitForPageToSettle() }
        }

        private var pageStep: Int {
            pdfView?.displayMode == .twoUp ? 2 : 1
        }

        func turnPage(direction: Int) {
            guard direction != 0, !isTransitioning,
                  let currentIndex = currentPageIndex() else { return }
            beginPageTransition()
            animatePageTurn(to: currentIndex + (direction > 0 ? pageStep : -pageStep), direction: direction > 0 ? 1 : -1)
        }

        private func currentPageIndex() -> Int? {
            guard let pdfView,
                  let page = pdfView.currentPage,
                  let document = pdfView.document else { return nil }
            let rawIndex = document.index(for: page)
            return pageStep == 2 ? (rawIndex / 2) * 2 : rawIndex
        }

        private func beginPageTransition() {
            guard !isTransitioning else { return }
            isTransitioning = true
            // Do not clear annotations here. For a custom swipe this method is
            // called from the pan gesture's .began state, well before the page
            // slide is committed. A cancelled/short swipe must leave notes visible.
        }

        private func notifyPageWillChangeIfNeeded() {
            guard !didNotifyPageWillChange else { return }
            didNotifyPageWillChange = true
            onPageWillChange()
        }

        private func restoreCurrentPageAfterCancelledSwipe() {
            guard let pdfView else { return }
            isTransitioning = false
            didNotifyPageWillChange = false
            pendingTargetPageIndex = nil
            publishPage(for: pdfView, force: true)
        }

        private func animatePageTurn(to targetIndex: Int, direction: Int) {
            guard let pdfView, let document = pdfView.document else {
                restoreCurrentPageAfterCancelledSwipe()
                return
            }
            if targetIndex < 0 {
                restoreCurrentPageAfterCancelledSwipe()
                onSetlistBoundary?(-1)
                return
            }
            if targetIndex >= document.pageCount {
                restoreCurrentPageAfterCancelledSwipe()
                onSetlistBoundary?(1)
                return
            }
            guard let currentIndex = currentPageIndex(),
                  currentIndex != targetIndex,
                  let targetPage = document.page(at: targetIndex) else {
                restoreCurrentPageAfterCancelledSwipe()
                return
            }

            // At this point the destination is valid and the swipe has been
            // committed. Save and clear the outgoing annotation canvas now, in
            // the same page-turn operation that prepares/starts the PDF slide.
            // This deliberately replaces the old gesture-.began timing.
            notifyPageWillChangeIfNeeded()
            onPageTransitionTarget(targetIndex + 1, direction)
            let bounds = pdfView.bounds
            guard bounds.width > 1, bounds.height > 1 else {
                onPageTransitionStarted()
                pdfView.go(to: targetPage)
                isTransitioning = false
                pendingTargetPageIndex = nil
                didNotifyPageWillChange = false
                publishPage(for: pdfView, force: true)
                return
            }

            let background = UIColor(red: 242.0 / 255.0, green: 243.0 / 255.0, blue: 245.0 / 255.0, alpha: 1.0)
            let scale = max(1, pdfView.window?.screen.scale ?? pdfView.traitCollection.displayScale)

            // Snapshot the entire visible spread so both pages slide together in
            // landscape. In portrait the helper returns the same single-page frame.
            let outgoingImage = spreadSnapshot(startingAt: currentIndex, in: pdfView, bounds: bounds, scale: scale)

            isAnimatingProgrammaticPage = true
            pendingTargetPageIndex = targetIndex
            pdfView.go(to: targetPage)
            pdfView.layoutIfNeeded()
            (pdfView as? FixedScalePDFView)?.lockZoomToFit()

            let incomingImage = spreadSnapshot(startingAt: targetIndex, in: pdfView, bounds: bounds, scale: scale)
            let transitionView = UIView(frame: bounds)
            transitionView.clipsToBounds = true
            transitionView.backgroundColor = background

            let outgoingSpreadView = UIImageView(image: outgoingImage)
            outgoingSpreadView.frame = bounds
            outgoingSpreadView.contentMode = .scaleToFill
            outgoingSpreadView.backgroundColor = background
            transitionView.addSubview(outgoingSpreadView)

            let incomingSpreadView = UIImageView(image: incomingImage)
            incomingSpreadView.frame = bounds
            incomingSpreadView.contentMode = .scaleToFill
            incomingSpreadView.backgroundColor = background
            transitionView.addSubview(incomingSpreadView)

            pdfView.addSubview(transitionView)
            pdfView.bringSubviewToFront(transitionView)

            let width = bounds.width
            let outgoingX = direction > 0 ? -width : width
            let incomingX = direction > 0 ? width : -width
            incomingSpreadView.frame = bounds.offsetBy(dx: incomingX, dy: 0)

            // Let SwiftUI lay out both page-specific handwriting canvases before
            // beginning the full-spread slide animation.
            DispatchQueue.main.async { [weak self, weak pdfView, weak transitionView, weak outgoingSpreadView, weak incomingSpreadView] in
                guard let self, let pdfView, let outgoingSpreadView, let incomingSpreadView else { return }
                self.onPageTransitionStarted()
                UIView.animate(withDuration: 0.35, delay: 0,
                               options: [.curveEaseOut, .beginFromCurrentState]) {
                    outgoingSpreadView.frame = bounds.offsetBy(dx: outgoingX, dy: 0)
                    incomingSpreadView.frame = bounds
                } completion: { [weak self, weak pdfView, weak transitionView] _ in
                    guard let self, let pdfView else { return }
                    transitionView?.removeFromSuperview()
                    self.isAnimatingProgrammaticPage = false
                    self.isTransitioning = false
                    self.didNotifyPageWillChange = false
                    self.pendingTargetPageIndex = nil
                    self.publishPage(for: pdfView, force: true)
                }
            }
        }

        private func spreadSnapshot(startingAt startIndex: Int, in pdfView: PDFView, bounds: CGRect, scale: CGFloat) -> UIImage {
            let format = UIGraphicsImageRendererFormat()
            format.scale = scale
            format.opaque = true
            let renderer = UIGraphicsImageRenderer(bounds: bounds, format: format)
            let pageCount = pdfView.document?.pageCount ?? 0
            let endIndex = min(pageCount, startIndex + pageStep)
            return renderer.image { context in
                UIColor(red: 242.0 / 255.0, green: 243.0 / 255.0, blue: 245.0 / 255.0, alpha: 1).setFill()
                context.cgContext.fill(bounds)
                guard startIndex >= 0, startIndex < pageCount else { return }
                for index in startIndex..<endIndex {
                    guard let page = pdfView.document?.page(at: index) else { continue }
                    let rect = visiblePageRect(for: page, in: pdfView, bounds: bounds)
                    let thumbnail = page.thumbnail(
                        of: CGSize(width: max(1, rect.width * scale), height: max(1, rect.height * scale)),
                        for: .cropBox
                    )
                    thumbnail.draw(in: rect)
                }
            }
        }

        private func visiblePageRect(for page: PDFPage, in pdfView: PDFView, bounds: CGRect) -> CGRect {
            let converted = pdfView.convert(page.bounds(for: .cropBox), from: page).integral
            guard converted.width.isFinite, converted.height.isFinite,
                  converted.width > 1, converted.height > 1 else {
                let pageBounds = page.bounds(for: .cropBox)
                let fitScale = min(bounds.width / max(pageBounds.width, 1), bounds.height / max(pageBounds.height, 1))
                let size = CGSize(width: pageBounds.width * fitScale, height: pageBounds.height * fitScale)
                return CGRect(x: bounds.midX - size.width / 2,
                              y: bounds.midY - size.height / 2,
                              width: size.width, height: size.height).integral
            }
            return converted
        }

        func publishPageLayout(for view: PDFView) {
            guard let document = view.document, document.pageCount > 0,
                  view.bounds.width > 1, view.bounds.height > 1 else { return }
            let startIndex = currentPageIndex() ?? 0
            let endIndex = min(document.pageCount, startIndex + pageStep)
            var rects: [Int: CGRect] = [:]
            var pageSizes: [Int: CGSize] = [:]
            for index in startIndex..<endIndex {
                guard let page = document.page(at: index) else { continue }
                let pageNumber = index + 1
                rects[pageNumber] = visiblePageRect(for: page, in: view, bounds: view.bounds)
                pageSizes[pageNumber] = page.bounds(for: .cropBox).size
            }
            let callback = onPageLayoutChanged
            DispatchQueue.main.async {
                callback(rects, pageSizes)
            }
        }

        private func waitForPageToSettle() {
            settleWorkItem?.cancel()
            stablePageSamples = 0
            settleStartedAt = Date()
            schedulePageSettleCheck()
        }

        private func schedulePageSettleCheck() {
            let work = DispatchWorkItem { [weak self] in
                guard let self, let pdfView = self.pdfView,
                      !self.customPanIsActive,
                      let currentIndex = self.currentPageIndex() else { return }

                if let target = self.pendingTargetPageIndex, currentIndex != target {
                    self.pendingTargetPageIndex = currentIndex
                    self.stablePageSamples = 0
                } else if !self.hasActivePageMotion(in: pdfView) {
                    self.stablePageSamples += 1
                } else {
                    self.stablePageSamples = 0
                }

                if self.stablePageSamples >= 3 && Date().timeIntervalSince(self.settleStartedAt) >= 0.10 {
                    self.isTransitioning = false
                    self.didNotifyPageWillChange = false
                    self.pendingTargetPageIndex = nil
                    self.publishPage(for: pdfView, force: true)
                    return
                }

                if Date().timeIntervalSince(self.settleStartedAt) >= 6.0,
                   self.pendingTargetPageIndex == currentIndex {
                    self.isTransitioning = false
                    self.didNotifyPageWillChange = false
                    self.pendingTargetPageIndex = nil
                    self.publishPage(for: pdfView, force: true)
                    return
                }
                self.schedulePageSettleCheck()
            }
            settleWorkItem = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.045, execute: work)
        }

        private func hasActivePageMotion(in view: UIView) -> Bool {
            if let scrollView = view as? UIScrollView,
               scrollView.isTracking || scrollView.isDragging || scrollView.isDecelerating { return true }
            if let animationKeys = view.layer.animationKeys(), !animationKeys.isEmpty { return true }
            return view.subviews.contains { hasActivePageMotion(in: $0) }
        }

        func publishPage(for view: PDFView, force: Bool = false) {
            let count = max(1, view.document?.pageCount ?? 1)
            let rawIndex = view.currentPage.flatMap { view.document?.index(for: $0) } ?? 0
            let step = view.displayMode == .twoUp && count > 1 ? 2 : 1
            let index = step == 2 ? (rawIndex / 2) * 2 : rawIndex
            guard force || index != lastPublishedPageIndex else { return }
            lastPublishedPageIndex = index
            onPageRendered(index + 1, min(count, index + step), count)
            publishPageLayout(for: view)
        }

        deinit {
            settleWorkItem?.cancel()
            NotificationCenter.default.removeObserver(self)
        }
    }
}

private struct DocumentWebView: UIViewRepresentable {
    let fileURL: URL
    @Binding var rotationDegrees: Double
    @Binding var brightness: Double
    @Binding var contrast: Double
    @Binding var zoomScale: Double
    @Binding var panX: Double
    @Binding var panY: Double
    let allowsImageGestures: Bool
    let initialSettingsLoaded: Bool
    var onImageRectChanged: ((CGRect) -> Void)? = nil

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        context.coordinator.installImageScheme(for: fileURL, in: configuration)
        configuration.userContentController.add(context.coordinator, name: "imageViewport")

        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = UIColor(red: 242.0 / 255.0, green: 243.0 / 255.0, blue: 245.0 / 255.0, alpha: 1)
        view.scrollView.backgroundColor = view.backgroundColor
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.isScrollEnabled = false
        view.scrollView.minimumZoomScale = 1
        view.scrollView.maximumZoomScale = 1
        view.scrollView.pinchGestureRecognizer?.isEnabled = false
        view.allowsBackForwardNavigationGestures = false
        context.coordinator.webView = view
        context.coordinator.load(into: view)
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        if context.coordinator.loadedURL?.standardizedFileURL != fileURL.standardizedFileURL {
            context.coordinator.updateImageURL(fileURL)
            context.coordinator.load(into: uiView)
        }
        context.coordinator.onImageRectChange = onImageRectChanged
        context.coordinator.onViewportChange = { newZoom, newPanX, newPanY in
            if abs(zoomScale - newZoom) > 0.001 { zoomScale = newZoom }
            // Pan offsets are normalized fractions of the preview size, not points.
            // Use a small epsilon so ordinary finger movement is captured and saved.
            if abs(panX - newPanX) > 0.0001 { panX = newPanX }
            if abs(panY - newPanY) > 0.0001 { panY = newPanY }
        }
        context.coordinator.apply(
            rotation: rotationDegrees,
            brightness: brightness,
            contrast: contrast,
            zoom: zoomScale,
            panX: panX,
            panY: panY,
            allowsGestures: allowsImageGestures,
            initialSettingsLoaded: initialSettingsLoaded
        )
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        weak var webView: WKWebView?
        var loadedURL: URL?
        var onViewportChange: ((Double, Double, Double) -> Void)?
        var onImageRectChange: ((CGRect) -> Void)?
        private var imageSchemeHandler: LocalImageSchemeHandler?
        private var isImageDocumentReady = false
        private var latestRotation: Double = 0
        private var latestBrightness: Double = 0
        private var latestContrast: Double = 0
        private var latestZoom: Double = 1
        private var latestPanX: Double = 0
        private var latestPanY: Double = 0
        private var latestAllowsGestures = false
        private var initialSettingsLoaded = false
        private var hasAppliedInitialSettings = false

        func installImageScheme(for url: URL, in configuration: WKWebViewConfiguration) {
            let handler = LocalImageSchemeHandler(fileURL: url)
            imageSchemeHandler = handler
            configuration.setURLSchemeHandler(handler, forURLScheme: "score-image")
        }

        func updateImageURL(_ url: URL) {
            loadedURL = url
            imageSchemeHandler?.fileURL = url
        }

        func load(into webView: WKWebView) {
            isImageDocumentReady = false
            hasAppliedInitialSettings = false
            let html = """
            <!doctype html>
            <html>
            <head>
              <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
              <meta name="apple-mobile-web-app-capable" content="yes">
              <style>
                html, body { width:100%; height:100%; margin:0; padding:0; overflow:hidden; background:#F2F3F5; touch-action:none; }
                body { position:fixed; inset:0; }
                #image { position:absolute; left:50%; top:50%; max-width:100%; max-height:100%; width:auto; height:auto; object-fit:contain; transform-origin:center center; transform:translate(-50%,-50%) rotate(0deg) scale(1); user-select:none; -webkit-user-drag:none; touch-action:none; }
              </style>
            </head>
            <body>
              <img id="image" src="score-image://local/document" draggable="false" alt="Document image">
              <script>
                (() => {
                  const image = document.getElementById('image');
                  let rotation = 0, brightness = 0, contrast = 0, zoom = 1;
                  let pinchStartDistance = 0, pinchStartZoom = 1;
                  let pinchStartMidpointX = 0, pinchStartMidpointY = 0;
                  let pinchStartPanX = 0, pinchStartPanY = 0;
                  let panX = 0, panY = 0;
                  let panStartX = 0, panStartY = 0, panOriginX = 0, panOriginY = 0;
                  let allowViewportGestures = false;
                  let nativeSettingsApplied = false;
                  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
                  const render = () => {
                    image.style.filter = `brightness(${clamp(1 + brightness / 100, 0, 2)}) contrast(${clamp(1 + contrast / 100, 0, 2)})`;
                    image.style.transform = `translate(calc(-50% + ${panX * window.innerWidth}px), calc(-50% + ${panY * window.innerHeight}px)) rotate(${rotation}deg) scale(${zoom})`;
                  };
                  const publishViewport = () => {
                    requestAnimationFrame(() => {
                      const rect = image.getBoundingClientRect();
                      try {
                        window.webkit.messageHandlers.imageViewport.postMessage({
                          zoom, panX, panY,
                          rect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
                        });
                      } catch (_) {}
                    });
                  };
                  window.setImageAdjustments = (r, b, c, z, x, y, gestures) => {
                    rotation = Number(r) || 0;
                    brightness = Number(b) || 0;
                    contrast = Number(c) || 0;
                    if (z !== undefined) zoom = clamp(Number(z) || 1, 0.9, 5);
                    if (x !== undefined) panX = Number(x) || 0;
                    if (y !== undefined) panY = Number(y) || 0;
                    if (gestures !== undefined) allowViewportGestures = Boolean(gestures);
                    nativeSettingsApplied = true;
                    render();
                    publishViewport();
                  };
                  const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
                  const midpoint = (a, b) => ({
                    x: (a.clientX + b.clientX) / 2,
                    y: (a.clientY + b.clientY) / 2
                  });
                  const beginTwoFingerGesture = touches => {
                    const mid = midpoint(touches[0], touches[1]);
                    pinchStartDistance = Math.max(1, distance(touches[0], touches[1]));
                    pinchStartZoom = zoom;
                    pinchStartMidpointX = mid.x;
                    pinchStartMidpointY = mid.y;
                    pinchStartPanX = panX;
                    pinchStartPanY = panY;
                  };
                  document.addEventListener('touchstart', event => {
                    if (!allowViewportGestures) return;
                    if (event.touches.length >= 2) {
                      beginTwoFingerGesture(event.touches);
                      // Claim both contacts immediately so WebKit does not wait for
                      // a later slider update before handing over its native gesture.
                      event.preventDefault();
                    } else if (event.touches.length === 1 && zoom > 1) {
                      panStartX = event.touches[0].clientX;
                      panStartY = event.touches[0].clientY;
                      panOriginX = panX;
                      panOriginY = panY;
                    }
                  }, { passive:false });
                  document.addEventListener('touchmove', event => {
                    if (!allowViewportGestures) return;
                    if (event.touches.length >= 2 && pinchStartDistance > 0) {
                      const first = event.touches[0];
                      const second = event.touches[1];
                      const currentDistance = Math.max(1, distance(first, second));
                      const mid = midpoint(first, second);
                      zoom = clamp(pinchStartZoom * currentDistance / pinchStartDistance, 0.9, 5);
                      // Translate the image using the movement of the two-finger
                      // midpoint as well as scaling it using the changing distance.
                      panX = pinchStartPanX + (mid.x - pinchStartMidpointX) / Math.max(1, window.innerWidth);
                      panY = pinchStartPanY + (mid.y - pinchStartMidpointY) / Math.max(1, window.innerHeight);
                      // Two-finger translation remains available at every zoom
                      // level, including the 90% minimum and the 100% fit size.
                      render();
                      publishViewport();
                      event.preventDefault();
                    } else if (event.touches.length === 1 && zoom > 1) {
                      panX = panOriginX + (event.touches[0].clientX - panStartX) / Math.max(1, window.innerWidth);
                      panY = panOriginY + (event.touches[0].clientY - panStartY) / Math.max(1, window.innerHeight);
                      render();
                      publishViewport();
                      event.preventDefault();
                    }
                  }, { passive:false });
                  document.addEventListener('touchend', event => {
                    if (!allowViewportGestures) return;
                    if (event.touches.length < 2) pinchStartDistance = 0;
                    if (event.touches.length === 1 && zoom > 1) {
                      panStartX = event.touches[0].clientX;
                      panStartY = event.touches[0].clientY;
                      panOriginX = panX;
                      panOriginY = panY;
                    } else if (event.touches.length === 0) {
                      panStartX = 0; panStartY = 0;
                      publishViewport();
                    }
                  }, { passive:true });
                  document.addEventListener('touchcancel', () => {
                    pinchStartDistance = 0;
                    panStartX = 0;
                    panStartY = 0;
                  }, { passive:true });
                  image.addEventListener('load', () => {
                    render();
                    if (nativeSettingsApplied) publishViewport();
                  });
                  window.addEventListener('resize', () => {
                    render();
                    if (nativeSettingsApplied) publishViewport();
                  });
                  // Keep the HTML defaults local until Swift has loaded the saved settings.
                  // Publishing default zoom/pan here would overwrite the persisted values.
                  render();
                })();
              </script>
            </body>
            </html>
            """
            webView.loadHTMLString(html, baseURL: nil)
            loadedURL = imageSchemeHandler?.fileURL
        }

        func apply(
            rotation: Double,
            brightness: Double,
            contrast: Double,
            zoom: Double,
            panX: Double,
            panY: Double,
            allowsGestures: Bool,
            initialSettingsLoaded: Bool
        ) {
            latestRotation = rotation
            latestBrightness = brightness
            latestContrast = contrast
            latestZoom = zoom
            latestPanX = panX
            latestPanY = panY
            latestAllowsGestures = allowsGestures
            self.initialSettingsLoaded = initialSettingsLoaded
            applyLatestSettingsIfReady()
        }

        private func applyLatestSettingsIfReady() {
            guard initialSettingsLoaded, isImageDocumentReady, let webView else { return }
            let gestureValue = latestAllowsGestures ? "true" : "false"
            let script = "window.setImageAdjustments && window.setImageAdjustments(\(latestRotation), \(latestBrightness), \(latestContrast), \(latestZoom), \(latestPanX), \(latestPanY), \(gestureValue));"
            webView.evaluateJavaScript(script) { [weak self] _, error in
                guard error == nil else {
                    if let error {
                        print("Could not apply saved image adjustments: \(error.localizedDescription)")
                    }
                    return
                }
                self?.hasAppliedInitialSettings = true
            }
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            isImageDocumentReady = false
            hasAppliedInitialSettings = false
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            // SwiftUI may call updateUIView before loadHTMLString has installed the
            // document's JavaScript handlers. Re-apply the latest state after the
            // page finishes loading so gestures work immediately on first entry.
            isImageDocumentReady = true
            applyLatestSettingsIfReady()
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            isImageDocumentReady = false
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            isImageDocumentReady = false
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            // Ignore startup viewport messages until the saved native settings have
            // been applied. A fresh WKWebView starts at zoom 1 / pan 0 by design.
            guard hasAppliedInitialSettings,
                  message.name == "imageViewport",
                  let body = message.body as? [String: Any],
                  let zoom = body["zoom"] as? Double,
                  let panX = body["panX"] as? Double,
                  let panY = body["panY"] as? Double else { return }
            let rect: CGRect? = {
                guard let rawRect = body["rect"] as? [String: Any],
                      let x = rawRect["x"] as? Double,
                      let y = rawRect["y"] as? Double,
                      let width = rawRect["width"] as? Double,
                      let height = rawRect["height"] as? Double,
                      width > 0, height > 0 else { return nil }
                return CGRect(x: x, y: y, width: width, height: height)
            }()
            let publishState = { [weak self] in
                if let rect { self?.onImageRectChange?(rect) }
                self?.onViewportChange?(zoom, panX, panY)
            }
            // WKScriptMessageHandler callbacks are normally delivered on the main
            // thread. Publish immediately there so a Save tap cannot race a queued
            // DispatchQueue hop and persist the previous pinch-zoom value.
            if Thread.isMainThread {
                publishState()
            } else {
                DispatchQueue.main.async(execute: publishState)
            }
        }
    }
}

private struct ImageAdjustmentSettings: Codable {
    var rotationDegrees: Double = 0
    var brightness: Double = 0
    var contrast: Double = 0
    var zoomScale: Double = 1
    var panX: Double = 0
    var panY: Double = 0

    private enum CodingKeys: String, CodingKey {
        case rotationDegrees, brightness, contrast, zoomScale, panX, panY
    }

    init(
        rotationDegrees: Double = 0,
        brightness: Double = 0,
        contrast: Double = 0,
        zoomScale: Double = 1,
        panX: Double = 0,
        panY: Double = 0
    ) {
        self.rotationDegrees = rotationDegrees
        self.brightness = brightness
        self.contrast = contrast
        self.zoomScale = zoomScale
        self.panX = panX
        self.panY = panY
    }

    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        rotationDegrees = try values.decodeIfPresent(Double.self, forKey: .rotationDegrees) ?? 0
        brightness = try values.decodeIfPresent(Double.self, forKey: .brightness) ?? 0
        contrast = try values.decodeIfPresent(Double.self, forKey: .contrast) ?? 0
        zoomScale = try values.decodeIfPresent(Double.self, forKey: .zoomScale) ?? 1
        panX = try values.decodeIfPresent(Double.self, forKey: .panX) ?? 0
        panY = try values.decodeIfPresent(Double.self, forKey: .panY) ?? 0
    }
}

/// Serves the selected local image into WKWebView through a private URL scheme.
/// This avoids relying on file:// read access from an HTML string document.
private final class LocalImageSchemeHandler: NSObject, WKURLSchemeHandler {
    var fileURL: URL

    init(fileURL: URL) {
        self.fileURL = fileURL
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        do {
            let data = try Data(contentsOf: fileURL, options: .mappedIfSafe)
            let mimeType = UTType(filenameExtension: fileURL.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
            guard let requestURL = urlSchemeTask.request.url else {
                urlSchemeTask.didFailWithError(URLError(.badURL))
                return
            }
            let response = URLResponse(
                url: requestURL,
                mimeType: mimeType,
                expectedContentLength: data.count,
                textEncodingName: nil
            )
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(data)
            urlSchemeTask.didFinish()
        } catch {
            urlSchemeTask.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}
}

/// Each handwriting layer owns an independent undo stack. UIResponder's default
/// undo manager is shared by the window, which would otherwise allow Undo in Shared
/// Notes to accidentally undo the latest action in My Notes (or vice versa).
private final class IsolatedPKCanvasView: PKCanvasView {
    private let canvasUndoManager = UndoManager()
    override var undoManager: UndoManager? { canvasUndoManager }
}

private struct PencilAnnotationCanvas: UIViewRepresentable {
    @Binding var drawing: PKDrawing
    let tool: AnnotationTool
    let color: Color
    let penThicknessMillimeters: Double
    let eraserWidth: Double
    let eraserMode: AnnotationEraserMode
    @Binding var undoManager: UndoManager?
    @Binding var canUndo: Bool
    @Binding var canRedo: Bool
    let reportsUndoState: Bool
    var onDrawingInteraction: (() -> Void)? = nil

    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIView(context: Context) -> PKCanvasView {
        let canvas = IsolatedPKCanvasView()
        canvas.backgroundColor = .clear
        canvas.isOpaque = false
        canvas.drawingPolicy = UIPencilInteraction.prefersPencilOnlyDrawing ? .pencilOnly : .anyInput
        canvas.delegate = context.coordinator
        canvas.drawing = drawing
        canvas.tool = selectedTool
        canvas.isUserInteractionEnabled = true
        context.coordinator.parent = self
        context.coordinator.refreshUndoState(from: canvas)
        return canvas
    }
    func updateUIView(_ canvas: PKCanvasView, context: Context) {
        context.coordinator.parent = self
        canvas.drawingPolicy = UIPencilInteraction.prefersPencilOnlyDrawing ? .pencilOnly : .anyInput
        canvas.tool = selectedTool
        if canvas.drawing != drawing {
            // A new page or a programmatic clear starts a fresh per-page history.
            canvas.drawing = drawing
            canvas.undoManager?.removeAllActions()
        }
        context.coordinator.refreshUndoState(from: canvas)
    }
    private var selectedTool: PKTool {
        switch tool {
        case .pen:
            // PencilKit measures in points. Convert the user-facing millimetres
            // (1 mm = 72 / 25.4 points) so the slider controls real stroke width.
            let widthInPoints = penThicknessMillimeters * 72.0 / 25.4
            return PKInkingTool(.pen, color: UIColor(color), width: CGFloat(widthInPoints))
        case .highlighter: return PKInkingTool(.marker, color: UIColor(color).withAlphaComponent(0.35), width: 18)
        case .eraser: return PKEraserTool(eraserMode == .wholeStroke ? .vector : .bitmap, width: CGFloat(eraserWidth))
        }
    }
    final class Coordinator: NSObject, PKCanvasViewDelegate {
        var parent: PencilAnnotationCanvas
        init(_ parent: PencilAnnotationCanvas) { self.parent = parent }

        func refreshUndoState(from canvasView: PKCanvasView) {
            guard parent.reportsUndoState else { return }
            // SwiftUI representable callbacks may run during view updates. Publish
            // undo state on the next main-loop turn to avoid mutating @State mid-render.
            DispatchQueue.main.async { [weak self, weak canvasView] in
                guard let self, let canvasView, self.parent.reportsUndoState else { return }
                let manager = canvasView.undoManager
                if self.parent.undoManager !== manager {
                    self.parent.undoManager = manager
                }
                let nextCanUndo = manager?.canUndo ?? false
                let nextCanRedo = manager?.canRedo ?? false
                if self.parent.canUndo != nextCanUndo { self.parent.canUndo = nextCanUndo }
                if self.parent.canRedo != nextCanRedo { self.parent.canRedo = nextCanRedo }
            }
        }

        func canvasViewDrawingDidChange(_ canvasView: PKCanvasView) {
            parent.drawing = canvasView.drawing
            parent.onDrawingInteraction?()
            // PKCanvasView closes its undo group after the drawing callback. Refresh
            // on the next main-loop turn so the buttons reflect the completed stroke.
            DispatchQueue.main.async { [weak self, weak canvasView] in
                guard let self, let canvasView else { return }
                self.refreshUndoState(from: canvasView)
            }
        }
    }
}

fileprivate struct ScoreWebView: UIViewRepresentable {
    let fileURL: URL
    @ObservedObject var bridge: ViewerBridge
    let cacheIdentity: String?
    let initialTranspositionSemitones: Int
    let initialPage: Int
    let isSetlistScore: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator(
            fileURL: fileURL,
            bridge: bridge,
            userFontsDirectory: FontLibraryStore.shared.fontsDirectory,
            initialTranspositionSemitones: initialTranspositionSemitones,
            initialPage: initialPage
        )
    }

    func makeUIView(context: Context) -> WKWebView {
        let isMSCZ = fileURL.pathExtension.lowercased() == "mscz"
        if isSetlistScore, isMSCZ,
           let cached = SetlistMSCZRenderCache.shared.attach(
                fileURL: fileURL,
                cacheIdentity: cacheIdentity,
                to: bridge,
                desiredTransposition: initialTranspositionSemitones,
                initialPage: initialPage
           ) {
            cached.isHidden = false
            cached.alpha = 1
            return cached
        }

        let webView = Self.makeConfiguredWebView(coordinator: context.coordinator, frame: .zero)
        context.coordinator.webView = webView
        bridge.webView = webView
        context.coordinator.startLocalViewerServer(for: webView)
        if isSetlistScore, isMSCZ {
            SetlistMSCZRenderCache.shared.store(webView: webView, coordinator: context.coordinator, for: fileURL, cacheIdentity: cacheIdentity)
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        let coordinator = SetlistMSCZRenderCache.shared.coordinator(for: uiView) ?? context.coordinator
        coordinator.update(fileURL: fileURL)
    }

    @MainActor
    fileprivate static func makeConfiguredWebView(coordinator: Coordinator, frame: CGRect) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.addScriptMessageHandler(coordinator, contentWorld: .page, name: "scoreFile")
        contentController.add(coordinator, contentWorld: .page, name: "viewerState")
        contentController.add(coordinator, contentWorld: .page, name: "viewerBridgeReady")

        let fontConfiguration = FontLibraryStore.shared.webViewerConfiguration
        if JSONSerialization.isValidJSONObject(fontConfiguration),
           let data = try? JSONSerialization.data(withJSONObject: fontConfiguration, options: [.fragmentsAllowed]),
           let json = String(data: data, encoding: .utf8) {
            let source = "window.nativeScoreFontConfig = \(json);"
            let fontConfigScript = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
            contentController.addUserScript(fontConfigScript)
        }

        let configuration = WKWebViewConfiguration()
        configuration.userContentController = contentController
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false

        let webView = WKWebView(frame: frame, configuration: configuration)
        webView.navigationDelegate = coordinator
        webView.isOpaque = false
        webView.backgroundColor = UIColor.systemBackground
        webView.scrollView.backgroundColor = UIColor.systemBackground
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView.scrollView.minimumZoomScale = 1
        webView.scrollView.maximumZoomScale = 1
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        webView.scrollView.alwaysBounceHorizontal = false
        webView.allowsBackForwardNavigationGestures = false

        let controlsTap = UITapGestureRecognizer(
            target: coordinator,
            action: #selector(Coordinator.handleViewerTap(_:))
        )
        controlsTap.delegate = coordinator
        controlsTap.cancelsTouchesInView = false
        controlsTap.delaysTouchesBegan = false
        controlsTap.delaysTouchesEnded = false
        webView.addGestureRecognizer(controlsTap)

        if #available(iOS 16.4, *) {
            webView.isInspectable = true
        }
        return webView
    }

    @MainActor
    fileprivate static func prepareInBackground(url: URL, transposition: Int) async -> (WKWebView, Coordinator)? {
        let normalizedURL = url.standardizedFileURL
        guard normalizedURL.pathExtension.lowercased() == "mscz" else { return nil }
        let bridge = ViewerBridge()
        let coordinator = Coordinator(
            fileURL: normalizedURL,
            bridge: bridge,
            userFontsDirectory: FontLibraryStore.shared.fontsDirectory,
            initialTranspositionSemitones: transposition,
            initialPage: 1
        )
        let webView = makeConfiguredWebView(
            coordinator: coordinator,
            frame: CGRect(x: 0, y: 0, width: 1024, height: 768)
        )
        coordinator.webView = webView
        bridge.webView = webView
        SetlistMSCZRenderCache.shared.registerPreloadingWebView(webView)

        let succeeded = await withTaskCancellationHandler {
            await withCheckedContinuation { (continuation: CheckedContinuation<Bool, Never>) in
                coordinator.preloadCompletion = { success in
                    continuation.resume(returning: success)
                }
                coordinator.startLocalViewerServer(for: webView)
                DispatchQueue.main.asyncAfter(deadline: .now() + 75) { [weak coordinator] in
                    coordinator?.completePreload(success: false)
                }
            }
        } onCancel: {
            DispatchQueue.main.async { [weak coordinator, weak webView] in
                coordinator?.completePreload(success: false)
                webView?.stopLoading()
            }
        }

        guard succeeded, !Task.isCancelled else {
            webView.stopLoading()
            SetlistMSCZRenderCache.shared.unregisterPreloadingWebView(webView)
            return nil
        }
        webView.isHidden = true
        return (webView, coordinator)
    }

    fileprivate final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler, WKScriptMessageHandlerWithReply, UIGestureRecognizerDelegate {
        private var localViewerServer: LocalViewerAssetServer?
        weak var webView: WKWebView?
        private var bridge: ViewerBridge
        private let userFontsDirectory: URL
        private let initialTranspositionSemitones: Int
        private let initialPage: Int
        private var fileURL: URL
        private let fileID = UUID().uuidString
        private var didRequestScore = false
        private var didReceiveBridgeReady = false
        fileprivate var preloadCompletion: ((Bool) -> Void)?
        private var didCompletePreload = false
        private var didPreloadReceiveReady = false
        private var didPreloadRenderFirstPage = false
        fileprivate var preloadedPageCount: Int { bridge.pageCount > 0 ? bridge.pageCount : 0 }

        init(fileURL: URL, bridge: ViewerBridge, userFontsDirectory: URL, initialTranspositionSemitones: Int, initialPage: Int) {
            self.fileURL = fileURL
            self.bridge = bridge
            self.userFontsDirectory = userFontsDirectory
            self.initialTranspositionSemitones = max(-11, min(11, initialTranspositionSemitones))
            self.initialPage = initialPage
        }

        deinit {
            localViewerServer?.stop()
        }

        func connect(to newBridge: ViewerBridge, desiredTransposition: Int, initialPage: Int) {
            let previousBridge = bridge
            let currentOffset = previousBridge.transpositionSemitones
            newBridge.pageDisplay = previousBridge.pageDisplay
            newBridge.isReady = previousBridge.isReady
            newBridge.errorMessage = previousBridge.errorMessage
            newBridge.tempoBpm = previousBridge.tempoBpm
            newBridge.originalTempoBpm = previousBridge.originalTempoBpm
            newBridge.isPlaying = previousBridge.isPlaying
            newBridge.currentBar = previousBridge.currentBar
            newBridge.maximumBar = previousBridge.maximumBar
            newBridge.currentPage = previousBridge.currentPage
            newBridge.pageCount = previousBridge.pageCount
            newBridge.renderedPage = previousBridge.renderedPage
            newBridge.renderedPageRevision = previousBridge.renderedPageRevision
            newBridge.scorePageRects = previousBridge.scorePageRects
            newBridge.previousScorePageRects = previousBridge.previousScorePageRects
            newBridge.pageTransitionID = previousBridge.pageTransitionID
            newBridge.controlsVisible = previousBridge.controlsVisible
            newBridge.transpositionSemitones = currentOffset
            newBridge.webView = webView
            bridge = newBridge

            guard previousBridge.isReady, let webView else { return }
            let requestedOffset = max(-11, min(11, desiredTransposition))
            if currentOffset != requestedOffset {
                webView.evaluateJavaScript("window.nativeViewer?.setTransposition(\(requestedOffset));")
            }
            if initialPage == Int.max {
                // This is also a safety net for a first-time/backward load that did
                // not have a retained renderer state: navigate after the viewer is ready.
                webView.evaluateJavaScript("window.nativeViewer?.goToPage(window.nativeViewer?.pageCount || 1);")
            }
        }

        func completePreload(success: Bool) {
            guard !didCompletePreload else { return }
            didCompletePreload = true
            let completion = preloadCompletion
            preloadCompletion = nil
            completion?(success)
        }

        private func updatePreloadCompletion() {
            guard didPreloadReceiveReady, didPreloadRenderFirstPage else { return }
            completePreload(success: true)
        }

        func startLocalViewerServer(for webView: WKWebView) {
            let server = LocalViewerAssetServer(userFontsDirectory: userFontsDirectory)
            localViewerServer = server
            server.start { [weak self, weak webView] result in
                DispatchQueue.main.async {
                    guard let self, let webView else { return }
                    switch result {
                    case .success(let pageURL):
                        webView.load(URLRequest(url: pageURL))
                    case .failure(let error):
                        self.bridge.errorMessage = "Unable to start the local audio resource server: \(error.localizedDescription)"
                        self.bridge.isReady = false
                        self.completePreload(success: false)
                    }
                }
            }
        }

        @objc func handleViewerTap(_ gesture: UITapGestureRecognizer) {
            guard gesture.state == .ended else { return }
            withAnimation(.easeInOut(duration: 0.25)) {
                bridge.controlsVisible.toggle()
            }
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            true
        }

        func update(fileURL newURL: URL) {
            guard newURL != fileURL else { return }
            fileURL = newURL
            didRequestScore = false
            requestScoreWhenReady()
        }

        func userContentController(
            _ userContentController: WKUserContentController,
            didReceive message: WKScriptMessage,
            replyHandler: @escaping (Any?, String?) -> Void
        ) {
            guard message.name == "scoreFile",
                  let body = message.body as? [String: Any],
                  let requestedID = body["id"] as? String,
                  requestedID == fileID else {
                replyHandler(nil, "Unknown score document")
                return
            }

            let requestedURL = fileURL
            DispatchQueue.global(qos: .userInitiated).async {
                do {
                    let archive = try Data(contentsOf: requestedURL, options: [.mappedIfSafe])
                    let extracted: [String: Data]
                    if requestedURL.pathExtension.lowercased() == "mscx" {
                        extracted = [requestedURL.lastPathComponent: archive]
                    } else {
                        extracted = try NativeZIPExtractor.extract(from: archive)
                    }
                    // Return only the extracted MSCZ members. ZIP parsing and Deflate decompression
                    // happen in native code; JavaScript receives files for MuseScore's MscReader.
                    let payload = extracted.mapValues { $0.base64EncodedString() }
                    DispatchQueue.main.async { replyHandler(payload, nil) }
                } catch {
                    DispatchQueue.main.async { replyHandler(nil, error.localizedDescription) }
                }
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            switch message.name {
            case "viewerBridgeReady":
                didReceiveBridgeReady = true
                requestScoreWhenReady()
            case "viewerState":
                guard let body = message.body as? [String: Any] else { return }
                let type = body["type"] as? String
                DispatchQueue.main.async { [weak self] in
                    guard let bridge = self?.bridge else { return }
                    if type == "error" {
                        bridge.errorMessage = body["message"] as? String ?? "Unknown error"
                        bridge.isReady = false
                        self?.completePreload(success: false)
                    } else if type == "mixerLayout" {
                        if let raw = body["instruments"],
                           JSONSerialization.isValidJSONObject(raw),
                           let data = try? JSONSerialization.data(withJSONObject: raw),
                           let decoded = try? JSONDecoder().decode([MixerInstrumentSection].self, from: data) {
                            let resetSections = decoded.map { section in
                                var updated = section
                                updated.voices = section.voices.map { voice in
                                    var reset = voice
                                    reset.volumeDb = 0
                                    return reset
                                }
                                return updated
                            }.sorted { lhs, rhs in
                                // Stable renderer group ID: keep Chord Symbols at the far left.
                                if lhs.id == "__chord_symbols__" { return rhs.id != "__chord_symbols__" }
                                if rhs.id == "__chord_symbols__" { return false }
                                return false
                            }
                            bridge.mixerSections = resetSections
                            for voice in resetSections.flatMap(\.voices) {
                                let encodedData = try? JSONSerialization.data(withJSONObject: [voice.id])
                                let encodedArray = encodedData.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
                                let encodedID = String(encodedArray.dropFirst().dropLast())
                                bridge.run("window.nativeViewer?.setMixerRowState(\(encodedID), {isMuted:\(voice.isMuted), isSolo:\(voice.isSolo), volumeDb:0}, 0);")
                            }
                        }
                        bridge.isMixerLoading = false
                    } else if type == "pageBoundary" {
                        let direction = (body["direction"] as? String) == "next" ? 1 : -1
                        bridge.onSetlistBoundary?(direction)
                    } else if type == "transposition" {
                        if let semitones = body["semitones"] as? Int {
                            bridge.transpositionSemitones = max(-11, min(11, semitones))
                            bridge.onTranspositionChange?(bridge.transpositionSemitones)
                        }
                    } else if type == "scorePageLayoutInvalidated" {
                        if !bridge.scorePageRects.isEmpty {
                            bridge.previousScorePageRects = bridge.scorePageRects
                            bridge.scorePageRects = [:]
                        }
                    } else if type == "scorePageLayout" {
                        if let entries = body["rects"] as? [[String: Any]] {
                            var rects: [Int: CGRect] = [:]
                            for entry in entries {
                                guard let page = entry["page"] as? Int,
                                      let x = entry["x"] as? Double,
                                      let y = entry["y"] as? Double,
                                      let width = entry["width"] as? Double,
                                      let height = entry["height"] as? Double,
                                      page > 0, width > 0, height > 0 else { continue }
                                rects[page] = CGRect(x: x, y: y, width: width, height: height)
                            }
                            if !rects.isEmpty { bridge.scorePageRects = rects }
                        }
                    } else if type == "pageWillChange" {
                        let fromPage = body["fromPage"] as? Int ?? bridge.renderedPage
                        let toPage = body["page"] as? Int ?? bridge.renderedPage
                        bridge.pageTransitionFromPage = max(1, fromPage)
                        bridge.pageTransitionToPage = max(1, toPage)
                        bridge.pageTransitionDirection = toPage >= fromPage ? 1 : -1
                        bridge.pageTransitionID += 1
                    } else if type == "pageTransitionStarted" {
                        if let page = body["page"] as? Int { bridge.pageTransitionToPage = max(1, page) }
                        if let direction = body["direction"] as? Int { bridge.pageTransitionDirection = direction >= 0 ? 1 : -1 }
                        if let page = body["page"] as? Int, let pages = body["pages"] as? Int, pages > 0 {
                            let pageEnd = body["pageEnd"] as? Int ?? page
                            bridge.pageDisplay = pageEnd > page ? "Pages \(page)–\(pageEnd) / \(pages)" : "Page \(page) / \(pages)"
                        }
                        bridge.pageTransitionStartedRevision += 1
                    } else if type == "pageRendered" {
                        if let page = body["page"] as? Int, page > 0 {
                            bridge.currentPage = page
                            bridge.renderedPage = page
                            bridge.renderedPageRevision += 1
                            self?.didPreloadRenderFirstPage = true
                            self?.updatePreloadCompletion()
                        }
                        if let pages = body["pages"] as? Int, pages > 0 {
                            bridge.pageCount = pages
                            if let page = body["page"] as? Int, page > 0 {
                                let pageEnd = body["pageEnd"] as? Int ?? page
                                bridge.pageDisplay = pageEnd > page ? "Pages \(page)–\(pageEnd) / \(pages)" : "Page \(page) / \(pages)"
                            }
                        }
                    } else if type == "playback" {
                        let status = body["status"] as? String ?? "stopped"
                        bridge.isPlaying = (status == "playing")
                        if let bar = body["barNumber"] as? Int, bar > 0 {
                            bridge.currentBar = bar
                        }
                        if let maxBar = body["maxBar"] as? Int, maxBar >= 0 {
                            bridge.maximumBar = maxBar
                        }
                    } else {
                        let page = body["page"] as? Int
                        let pages = body["pages"] as? Int
                        if let page, let pages, pages > 0 {
                            let pageEnd = body["pageEnd"] as? Int ?? page
                            bridge.pageDisplay = pageEnd > page ? "Pages \(page)–\(pageEnd) / \(pages)" : "Page \(page) / \(pages)"
                            bridge.currentPage = page
                            bridge.pageCount = pages
                        }
                        if let bpm = body["tempoBpm"] as? Double, bpm > 0 {
                            bridge.tempoBpm = bpm
                        } else if let bpm = body["tempoBpm"] as? Int, bpm > 0 {
                            bridge.tempoBpm = Double(bpm)
                        }
                        if let original = body["originalTempoBpm"] as? Double, original > 0 {
                            bridge.originalTempoBpm = original
                        } else if let original = body["originalTempoBpm"] as? Int, original > 0 {
                            bridge.originalTempoBpm = Double(original)
                        }
                        if let status = body["playbackStatus"] as? String {
                            bridge.isPlaying = (status == "playing")
                        }
                        if let bar = body["currentBar"] as? Int, bar > 0 {
                            bridge.currentBar = bar
                        }
                        if let maxBar = body["maximumBar"] as? Int, maxBar >= 0 {
                            bridge.maximumBar = maxBar
                        }
                        if type == "ready" {
                            let transpositionApplied = body["transpositionApplied"] as? Bool ?? true
                            if transpositionApplied,
                               let semitones = body["transpositionSemitones"] as? Int {
                                bridge.transpositionSemitones = max(-11, min(11, semitones))
                                bridge.onTranspositionChange?(bridge.transpositionSemitones)
                            }
                            bridge.isReady = true
                            bridge.errorMessage = nil
                            if let page = body["page"] as? Int { bridge.currentPage = page }
                            if let pages = body["pages"] as? Int { bridge.pageCount = pages }
                            self?.didPreloadReceiveReady = true
                            self?.updatePreloadCompletion()
                        }
                    }
                }
            default:
                break
            }
        }

        private func requestScoreWhenReady() {
            guard !didRequestScore, let webView else { return }
            didRequestScore = true
            let id = Self.javascriptString(fileID)
            let filename = Self.javascriptString(fileURL.lastPathComponent)
            let initialOffset = initialTranspositionSemitones
            let requestedInitialPage = initialPage == Int.max ? 0 : max(1, initialPage)
            // WKWebView's evaluateJavaScript API cannot bridge a JavaScript Promise
            // as its completion result. openScoreFromNative is async, so invoke it
            // without returning the Promise; the JS function reports real failures
            // through the viewerState message handler.
            let script = """
            (function () {
                if (typeof window.openScoreFromNative !== "function") {
                    window.webkit?.messageHandlers?.viewerState?.postMessage({
                        type: "error",
                        message: "The viewer bridge has not finished initializing."
                    });
                    return null;
                }
                window.openScoreFromNative(\(id), \(filename), \(initialOffset), \(requestedInitialPage)).catch(function (error) {
                    console.error("Native score load failed:", error);
                });
                return null;
            })();
            """
            webView.evaluateJavaScript(script) { [weak self] _, error in
                guard let error else { return }
                DispatchQueue.main.async {
                    self?.didRequestScore = false
                    self?.bridge.errorMessage = error.localizedDescription
                    self?.completePreload(success: false)
                }
            }
        }

        private static func javascriptString(_ value: String) -> String {
            let data = try! JSONSerialization.data(withJSONObject: [value], options: [])
            let encoded = String(data: data, encoding: .utf8) ?? "[\"\"]"
            return String(encoded.dropFirst().dropLast())
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            DispatchQueue.main.async { [weak self] in
                self?.bridge.errorMessage = "Unable to load the local score viewer: \(error.localizedDescription)"
                self?.bridge.isReady = false
                self?.completePreload(success: false)
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            DispatchQueue.main.async { [weak self] in
                self?.bridge.errorMessage = "Score viewer navigation was interrupted: \(error.localizedDescription)"
                self?.bridge.isReady = false
                self?.completePreload(success: false)
            }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            DispatchQueue.main.async { [weak self] in
                self?.bridge.errorMessage = "The WKWebView content process stopped. Return to MeloScore and reopen the file."
                self?.bridge.isReady = false
                self?.completePreload(success: false)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            // A failed ES-module import used to leave the screen permanently white.
            // The HTML bootstrap now reports module errors; this timeout is a final fallback.
            DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
                guard let self,
                      !self.didReceiveBridgeReady,
                      self.bridge.errorMessage == nil else { return }
                self.bridge.errorMessage = "The viewer page loaded, but the score engine did not start. Make sure the MSCZViewer resource folder is included in the app target."
                self.bridge.isReady = false
                self.completePreload(success: false)
            }
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let scheme = navigationAction.request.url?.scheme else {
                decisionHandler(.cancel)
                return
            }
            let isLocalViewer = scheme == "http" && navigationAction.request.url?.host == "127.0.0.1"
            decisionHandler(isLocalViewer ? .allow : .cancel)
        }
    }
}

/// Retains one fully parsed and rendered WKWebView per MSCZ while a Setlist is open.
/// Preparation is sequential to avoid starting several MuseScore Core layouts at once.
@MainActor
final class SetlistMSCZRenderCache: ObservableObject {
    static let shared = SetlistMSCZRenderCache()

    @Published private(set) var preloadingWebViews: [WKWebView] = []
    @Published private(set) var completedCount = 0
    @Published private(set) var totalCount = 0

    private struct Entry {
        let webView: WKWebView
        let coordinator: ScoreWebView.Coordinator
    }

    private var entries: [String: Entry] = [:]
    private var preparationGeneration = UUID()
    private var backgroundPreparationTask: Task<Void, Never>?
    private var completedPreparationKeys: Set<String> = []

    private init() {}

    var progress: Double {
        guard totalCount > 0 else { return 1 }
        return Double(completedCount) / Double(totalCount)
    }

    func prepareSetlist(tracks: [SetlistReaderTrack], setlistID: String) async {
        backgroundPreparationTask?.cancel()
        backgroundPreparationTask = nil

        let generation = UUID()
        preparationGeneration = generation
        var seen = Set<String>()
        let msczTracks = tracks.filter { $0.url.pathExtension.lowercased() == "mscz" }.filter { track in
            seen.insert(Self.cacheKey(setlistID: setlistID, trackID: track.trackID)).inserted
        }
        totalCount = msczTracks.count
        completedCount = 0
        completedPreparationKeys = []
        preloadingWebViews = []
        guard !msczTracks.isEmpty else { return }

        // Prepare the first visible occurrence first. Track identity is part of
        // the cache key, so repeated appearances of one Score can retain different keys.
        if let firstTrack = msczTracks.first {
            await prepareSetlistTrack(firstTrack, setlistID: setlistID, generation: generation)
        }
        guard !Task.isCancelled, preparationGeneration == generation else { return }
        let remaining = Array(msczTracks.dropFirst())
        guard !remaining.isEmpty else {
            preloadingWebViews = []
            return
        }
        backgroundPreparationTask = Task { @MainActor [weak self] in
            guard let self else { return }
            for track in remaining {
                guard !Task.isCancelled, self.preparationGeneration == generation else { break }
                await self.prepareSetlistTrack(track, setlistID: setlistID, generation: generation)
            }
            if self.preparationGeneration == generation { self.preloadingWebViews = [] }
        }
    }

    private func prepareSetlistTrack(_ track: SetlistReaderTrack, setlistID: String, generation: UUID) async {
        let key = Self.cacheKey(setlistID: setlistID, trackID: track.trackID)
        guard preparationGeneration == generation else { return }
        if entries[key] != nil {
            markPreparationCompleted(for: key)
            return
        }
        if let prepared = await ScoreWebView.prepareInBackground(url: track.url, transposition: track.savedTransposition) {
            guard preparationGeneration == generation, !Task.isCancelled else {
                prepared.0.stopLoading()
                prepared.0.navigationDelegate = nil
                unregisterPreloadingWebView(prepared.0)
                return
            }
            if entries[key] == nil {
                entries[key] = Entry(webView: prepared.0, coordinator: prepared.1)
            } else {
                prepared.0.stopLoading()
                prepared.0.navigationDelegate = nil
                unregisterPreloadingWebView(prepared.0)
            }
        }
        markPreparationCompleted(for: key)
    }

    private func markPreparationCompleted(for key: String) {
        if completedPreparationKeys.insert(key).inserted {
            completedCount = completedPreparationKeys.count
        }
    }

    private static func cacheKey(setlistID: String, trackID: String) -> String {
        "setlist:\(setlistID)|track:\(trackID)"
    }

    func attach(
        fileURL: URL,
        cacheIdentity: String?,
        to bridge: ViewerBridge,
        desiredTransposition: Int,
        initialPage: Int
    ) -> WKWebView? {
        guard let key = cacheIdentity, let entry = entries[key] else { return nil }
        unregisterPreloadingWebView(entry.webView)
        entry.coordinator.connect(
            to: bridge,
            desiredTransposition: desiredTransposition,
            initialPage: initialPage
        )
        // The preload host itself is non-interactive, but a cached WKWebView
        // must be interactive again once it is attached to the live reader.
        // Keeping this on the WebView disabled would suppress both its native
        // tap recognizer (toolbar visibility) and the viewer's DOM touch handlers
        // (horizontal page swipes and Setlist boundary navigation).
        entry.webView.isUserInteractionEnabled = true
        entry.webView.scrollView.isUserInteractionEnabled = true
        entry.webView.isHidden = false
        entry.webView.alpha = 1
        return entry.webView
    }

    fileprivate func store(webView: WKWebView, coordinator: ScoreWebView.Coordinator, for url: URL, cacheIdentity: String?) {
        guard let cacheIdentity else { return }
        entries[cacheIdentity] = Entry(webView: webView, coordinator: coordinator)
    }

    fileprivate func coordinator(for webView: WKWebView) -> ScoreWebView.Coordinator? {
        entries.values.first(where: { $0.webView === webView })?.coordinator
    }

    func registerPreloadingWebView(_ webView: WKWebView) {
        if !preloadingWebViews.contains(where: { $0 === webView }) {
            preloadingWebViews.append(webView)
        }
    }

    func unregisterPreloadingWebView(_ webView: WKWebView) {
        preloadingWebViews.removeAll { $0 === webView }
    }

    func finalPageNumber(for url: URL, setlistID: String? = nil, trackID: String? = nil) -> Int? {
        let normalized = url.standardizedFileURL
        switch normalized.pathExtension.lowercased() {
        case "mscz":
            let cacheIdentity = (setlistID != nil && trackID != nil)
                ? Self.cacheKey(setlistID: setlistID!, trackID: trackID!)
                : nil
            guard let cacheIdentity,
                  let count = entries[cacheIdentity]?.coordinator.preloadedPageCount,
                  count > 0 else { return nil }
            return count
        case "pdf":
            guard let count = PDFDocument(url: normalized)?.pageCount, count > 0 else { return nil }
            return count
        case "tif", "tiff", "gif":
            guard let source = CGImageSourceCreateWithURL(normalized as CFURL, nil) else { return nil }
            let count = CGImageSourceGetCount(source)
            return count > 0 ? count : nil
        default:
            return 1
        }
    }

    func clear(tracks: [SetlistReaderTrack], setlistID: String) {
        backgroundPreparationTask?.cancel()
        backgroundPreparationTask = nil
        preparationGeneration = UUID()
        completedPreparationKeys = []
        let keys = Set(tracks.map { Self.cacheKey(setlistID: setlistID, trackID: $0.trackID) })
        for key in keys {
            if let entry = entries.removeValue(forKey: key) {
                entry.webView.stopLoading()
                entry.webView.navigationDelegate = nil
            }
        }
        preloadingWebViews.removeAll()
        completedCount = 0
        totalCount = 0
    }
}

struct SetlistPreloadWebViewHost: UIViewRepresentable {
    let webViews: [WKWebView]

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.backgroundColor = .clear
        view.isUserInteractionEnabled = false
        view.clipsToBounds = true
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        let retainedIDs = Set(webViews.map { ObjectIdentifier($0) })
        for subview in uiView.subviews where !retainedIDs.contains(ObjectIdentifier(subview)) {
            subview.removeFromSuperview()
        }
        for webView in webViews {
            if webView.superview !== uiView {
                uiView.addSubview(webView)
            }
            webView.frame = uiView.bounds
            webView.isHidden = false
            // Keep background-preloaded pages visually transparent behind the
            // active score. attach() restores alpha to 1 when a page is selected.
            webView.alpha = 0.001
            // Keep the child WebView interactive. The containing preload host
            // already has isUserInteractionEnabled = false, so it cannot receive
            // user input while pre-rendering. Leaving the child enabled means its
            // gesture recognizers work immediately after it is moved into the
            // active ScoreWebView; attach() also explicitly restores this state.
        }
    }
}

/// Serves only the app-bundled viewer assets over 127.0.0.1.
/// Loopback HTTP origins are treated as potentially trustworthy by WebKit, which
/// allows AudioWorklet to run; no request is exposed to the LAN or internet.
private final class LocalViewerAssetServer {
    private let queue = DispatchQueue(label: "com.app.cch.meloscore.viewer-assets", qos: .userInitiated)
    private let userFontsDirectory: URL

    init(userFontsDirectory: URL) {
        self.userFontsDirectory = userFontsDirectory.standardizedFileURL
    }

    private let resourceRoot: URL = {
        let bundleRoot = Bundle.main.resourceURL ?? URL(fileURLWithPath: Bundle.main.bundlePath)
        let directFolder = bundleRoot.appendingPathComponent("MSCZViewer", isDirectory: true).standardizedFileURL
        if FileManager.default.fileExists(atPath: directFolder.appendingPathComponent("viewer.html").path) {
            return directFolder
        }
        return bundleRoot
            .appendingPathComponent("Resources", isDirectory: true)
            .appendingPathComponent("MSCZViewer", isDirectory: true)
            .standardizedFileURL
    }()

    private var listener: NWListener?
    private var hasCompletedStart = false

    func start(completion: @escaping (Result<URL, Error>) -> Void) {
        do {
            let parameters = NWParameters.tcp
            parameters.requiredLocalEndpoint = .hostPort(host: .ipv4(.loopback), port: .any)
            let listener = try NWListener(using: parameters)
            self.listener = listener
            listener.stateUpdateHandler = { [weak self] state in
                guard let self else { return }
                switch state {
                case .ready:
                    guard !self.hasCompletedStart, let port = self.listener?.port,
                          let url = URL(string: "http://127.0.0.1:\(port.rawValue)/viewer.html") else { return }
                    self.hasCompletedStart = true
                    completion(.success(url))
                case .failed(let error):
                    guard !self.hasCompletedStart else { return }
                    self.hasCompletedStart = true
                    completion(.failure(error))
                    self.listener?.cancel()
                case .cancelled:
                    break
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                guard let self else { connection.cancel(); return }
                connection.start(queue: self.queue)
                self.receiveRequest(on: connection, accumulated: Data())
            }
            listener.start(queue: queue)
        } catch {
            hasCompletedStart = true
            completion(.failure(error))
        }
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func receiveRequest(on connection: NWConnection, accumulated: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
            guard let self else { connection.cancel(); return }
            var requestData = accumulated
            if let data { requestData.append(data) }
            let terminator = Data([13, 10, 13, 10])
            if let range = requestData.range(of: terminator) {
                let headerData = requestData.subdata(in: 0..<range.lowerBound)
                self.respond(to: headerData, on: connection)
            } else if error != nil || isComplete || requestData.count >= 64 * 1024 {
                self.send(status: 400, reason: "Bad Request", body: Data("Bad Request".utf8), mimeType: "text/plain; charset=utf-8", on: connection)
            } else {
                self.receiveRequest(on: connection, accumulated: requestData)
            }
        }
    }

    private func respond(to headerData: Data, on connection: NWConnection) {
        guard let header = String(data: headerData, encoding: .utf8),
              let requestLine = header.components(separatedBy: "\r\n").first else {
            send(status: 400, reason: "Bad Request", body: Data("Bad Request".utf8), mimeType: "text/plain; charset=utf-8", on: connection)
            return
        }
        let components = requestLine.split(separator: " ", omittingEmptySubsequences: true)
        guard components.count >= 2 else {
            send(status: 400, reason: "Bad Request", body: Data("Bad Request".utf8), mimeType: "text/plain; charset=utf-8", on: connection)
            return
        }
        let method = String(components[0]).uppercased()
        guard method == "GET" || method == "HEAD" else {
            send(status: 405, reason: "Method Not Allowed", body: Data("Method Not Allowed".utf8), mimeType: "text/plain; charset=utf-8", on: connection)
            return
        }

        let rawTarget = String(components[1]).split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? "/"
        let decodedPath = rawTarget.removingPercentEncoding ?? rawTarget
        let relativePath = decodedPath.trimmingCharacters(in: CharacterSet(charactersIn: "/")).isEmpty
            ? "viewer.html"
            : decodedPath.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let candidate: URL
        if relativePath.hasPrefix("user-fonts/") {
            let fileName = String(relativePath.dropFirst("user-fonts/".count))
            guard !fileName.isEmpty,
                  !fileName.contains("/"),
                  !fileName.contains("\\") else {
                send(status: 404, reason: "Not Found", body: Data("Not Found".utf8), mimeType: "text/plain; charset=utf-8", on: connection, headOnly: method == "HEAD")
                return
            }
            candidate = userFontsDirectory.appendingPathComponent(fileName).standardizedFileURL
            guard candidate.path.hasPrefix(userFontsDirectory.path + "/") else {
                send(status: 404, reason: "Not Found", body: Data("Not Found".utf8), mimeType: "text/plain; charset=utf-8", on: connection, headOnly: method == "HEAD")
                return
            }
        } else {
            candidate = resourceRoot.appendingPathComponent(relativePath).standardizedFileURL
            guard candidate.path.hasPrefix(resourceRoot.path + "/") || candidate == resourceRoot else {
                send(status: 404, reason: "Not Found", body: Data("Not Found".utf8), mimeType: "text/plain; charset=utf-8", on: connection, headOnly: method == "HEAD")
                return
            }
        }
        guard FileManager.default.fileExists(atPath: candidate.path) else {
            send(status: 404, reason: "Not Found", body: Data("Not Found".utf8), mimeType: "text/plain; charset=utf-8", on: connection, headOnly: method == "HEAD")
            return
        }

        do {
            let data = try Data(contentsOf: candidate, options: [.mappedIfSafe])
            send(status: 200, reason: "OK", body: data, mimeType: Self.mimeType(for: candidate.pathExtension), on: connection, headOnly: method == "HEAD")
        } catch {
            send(status: 500, reason: "Internal Server Error", body: Data("Resource read failed".utf8), mimeType: "text/plain; charset=utf-8", on: connection, headOnly: method == "HEAD")
        }
    }

    private func send(
        status: Int,
        reason: String,
        body: Data,
        mimeType: String,
        on connection: NWConnection,
        headOnly: Bool = false
    ) {
        let header = "HTTP/1.1 \(status) \(reason)\r\n" +
            "Content-Type: \(mimeType)\r\n" +
            "Content-Length: \(body.count)\r\n" +
            "Access-Control-Allow-Origin: *\r\n" +
            "Access-Control-Allow-Methods: GET, HEAD\r\n" +
            "X-Content-Type-Options: nosniff\r\n" +
            "Cache-Control: no-cache\r\n" +
            "Connection: close\r\n\r\n"
        // Send the header and the file payload separately. The SoundFont is
        // about 51 MB; joining it to the header would allocate another full-size
        // response buffer while WebKit is already loading the bank.
        connection.send(
            content: Data(header.utf8),
            contentContext: .defaultMessage,
            isComplete: false,
            completion: .contentProcessed { error in
                guard error == nil else { connection.cancel(); return }
                connection.send(
                    content: headOnly ? nil : body,
                    contentContext: .defaultMessage,
                    isComplete: true,
                    completion: .contentProcessed { _ in connection.cancel() }
                )
            }
        )
    }

    private static func mimeType(for extensionName: String) -> String {
        switch extensionName.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "xml": return "application/xml; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "ttf": return "font/ttf"
        case "otf": return "font/otf"
        case "woff": return "font/woff"
        case "woff2": return "font/woff2"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif": return "image/gif"
        case "wasm": return "application/wasm"
        default: return "application/octet-stream"
        }
    }
}

private struct MixerModalView: View {
    @ObservedObject var bridge: ViewerBridge
    @Binding var sections: [MixerInstrumentSection]
    let isLoading: Bool
    let onRowChanged: (MixerVoiceControl, Double) -> Void
    let onAllOnOff: (Bool) -> Void
    let onClose: () -> Void

    @State private var barInput = "1"
    @FocusState private var isBarInputFocused: Bool

    private var allMuted: Bool {
        let voices = sections.flatMap(\.voices)
        return !voices.isEmpty && voices.allSatisfy { $0.isMuted }
    }

    private func sectionWidth(for section: MixerInstrumentSection) -> CGFloat {
        let voiceCount = max(section.voices.count, 1)
        let voiceColumnWidth: CGFloat = voiceCount == 1 ? 164 : 140
        let spacing: CGFloat = 10
        let horizontalPadding: CGFloat = 28
        return max(210, CGFloat(voiceCount) * voiceColumnWidth
                   + CGFloat(max(voiceCount - 1, 0)) * spacing
                   + horizontalPadding)
    }

    private func totalContentWidth() -> CGFloat {
        let sectionsWidth = sections.reduce(CGFloat.zero) { partial, section in
            partial + sectionWidth(for: section) + 28
        }
        let dividersWidth = CGFloat(max(sections.count - 1, 0))
        return sectionsWidth + dividersWidth + 16
    }

    private func goToEnteredBar() {
        let requested = max(1, Int(barInput.trimmingCharacters(in: .whitespacesAndNewlines)) ?? bridge.currentBar)
        let target = bridge.maximumBar > 0 ? min(requested, bridge.maximumBar) : requested
        bridge.run("window.nativeViewer?.goToBar(\(target));")
        bridge.currentBar = target
        barInput = String(target)
        isBarInputFocused = false
    }

    var body: some View {
        GeometryReader { modalGeometry in
            VStack(spacing: 0) {
                mixerHeader
                    .background(Color(uiColor: .systemGroupedBackground))

                Group {
                    if isLoading {
                        ProgressView("Preparing mixer…")
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else if sections.isEmpty {
                        Text("No instrument channels are available for this score.")
                            .font(.callout)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                            .padding(24)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else {
                        GeometryReader { mixerGeometry in
                            let contentWidth = totalContentWidth()
                            let shouldCenter = contentWidth <= mixerGeometry.size.width
                            let dividerHeight = max(0, mixerGeometry.size.height - 100)

                            ScrollView(.horizontal, showsIndicators: true) {
                                HStack(alignment: .center, spacing: 0) {
                                    ForEach(sections.indices, id: \.self) { index in
                                        InstrumentMixerSectionView(
                                            section: $sections[index],
                                            availableHeight: mixerGeometry.size.height,
                                            onRowChanged: onRowChanged
                                        )
                                        .frame(
                                            width: sectionWidth(for: sections[index]),
                                            height: mixerGeometry.size.height,
                                            alignment: .top
                                        )
                                        .padding(.horizontal, 14)

                                        if index < sections.count - 1 {
                                            Rectangle()
                                                .fill(Color.primary.opacity(0.14))
                                                .frame(width: 1, height: dividerHeight)
                                                .padding(.vertical, 50)
                                        }
                                    }
                                }
                                .padding(.horizontal, 8)
                                .frame(
                                    minWidth: mixerGeometry.size.width,
                                    minHeight: mixerGeometry.size.height,
                                    alignment: shouldCenter ? .center : .leading
                                )
                            }
                        }
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)

                mixerPlaybackControls
            }
            .frame(width: modalGeometry.size.width, height: modalGeometry.size.height)
            .background(Color(uiColor: .systemGroupedBackground))
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .onAppear {
            barInput = String(bridge.currentBar)
        }
        .onChange(of: bridge.currentBar) { _, newBar in
            guard !isBarInputFocused else { return }
            barInput = String(newBar)
        }
        .onChange(of: isBarInputFocused) { _, isFocused in
            if !isFocused {
                barInput = String(bridge.currentBar)
            }
        }
    }

    private var mixerHeader: some View {
        HStack {
            Button(action: onClose) {
                Image(systemName: "xmark")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(Color.black)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Close Mixer")

            Spacer()
            Text("Mixer")
                .font(.headline)
            Spacer()

            Button {
                // Mute every voice unless they are already all muted; in that case unmute all.
                let shouldUnmute = allMuted
                for sectionIndex in sections.indices {
                    for voiceIndex in sections[sectionIndex].voices.indices {
                        sections[sectionIndex].voices[voiceIndex].isMuted = !shouldUnmute
                        sections[sectionIndex].voices[voiceIndex].isSolo = false
                    }
                }
                onAllOnOff(shouldUnmute)
            } label: {
                Image(systemName: allMuted ? "speaker.wave.2.fill" : "speaker.slash.fill")
                    .font(.system(size: 20, weight: .medium))
                    .foregroundStyle(Color.black)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(allMuted ? "Unmute All" : "Mute All")
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 8)
    }

    private var mixerPlaybackControls: some View {
        HStack(spacing: 22) {
            Button {
                let requested = max(1, Int(barInput.trimmingCharacters(in: .whitespacesAndNewlines)) ?? bridge.currentBar)
                let target = bridge.maximumBar > 0 ? min(requested, bridge.maximumBar) : requested
                isBarInputFocused = false
                if bridge.isPlaying {
                    bridge.run("window.nativeViewer?.play();")
                } else {
                    bridge.run("window.nativeViewer?.goToBar(\(target)); window.nativeViewer?.play();")
                    bridge.currentBar = target
                    barInput = String(target)
                }
            } label: {
                Image(systemName: bridge.isPlaying ? "pause.fill" : "play.fill")
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(Color.black)
                    .frame(width: 42, height: 42)
                    .background(Color.white, in: Circle())
                    .overlay(Circle().stroke(Color.black.opacity(0.22), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(bridge.isPlaying ? "Pause playback" : "Start playback")

            HStack(spacing: 8) {
                Text("Bar:")
                    .font(.body.weight(.medium))
                    .foregroundStyle(Color.black)
                TextField("1", text: $barInput)
                    .keyboardType(.numberPad)
                    .textFieldStyle(.roundedBorder)
                    .frame(width: 72)
                    .focused($isBarInputFocused)
                    .onSubmit(goToEnteredBar)

            }
            .accessibilityElement(children: .contain)

            Button {
                isBarInputFocused = false
                bridge.run("window.nativeViewer?.stop();")
            } label: {
                Image(systemName: "stop.fill")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(Color.black)
                    .frame(width: 42, height: 42)
                    .background(Color.white, in: Circle())
                    .overlay(Circle().stroke(Color.black.opacity(0.22), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Stop playback")
        }
        .frame(maxWidth: .infinity, alignment: .center)
        .padding(.horizontal, 22)
        .padding(.vertical, 10)
        .background(Color(uiColor: .systemGroupedBackground))
        .foregroundStyle(Color.black)
        .fixedSize(horizontal: false, vertical: true)
    }
}

private struct InstrumentMixerSectionView: View {
    @Binding var section: MixerInstrumentSection
    let availableHeight: CGFloat
    let onRowChanged: (MixerVoiceControl, Double) -> Void

    private var voiceColumnWidth: CGFloat {
        section.voices.count == 1 ? 164 : 140
    }

    private var sliderHeight: CGFloat {
        max(120, availableHeight - 300)
    }

    var body: some View {
        VStack(alignment: .center, spacing: 16) {
            Text(section.name)
                .font(.headline.weight(.semibold))
                .foregroundStyle(.primary)
                .lineLimit(2)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, alignment: .center)
                .padding(.bottom, 2)

            HStack(alignment: .top, spacing: 10) {
                ForEach($section.voices) { $voice in
                    MixerVoiceStripView(
                        voice: $voice,
                        sliderHeight: sliderHeight,
                        onRowChanged: onRowChanged
                    )
                    .frame(width: voiceColumnWidth)
                }
            }
            .frame(maxWidth: .infinity, alignment: .center)

            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .padding(.top, 8)
    }
}

private struct MixerVerticalSlider: View {
    @Binding var value: Double
    let range: ClosedRange<Double>

    private let trackWidth: CGFloat = 8
    private let thumbWidth: CGFloat = 30
    private let thumbHeight: CGFloat = 56

    private func clamped(_ value: Double) -> Double {
        min(range.upperBound, max(range.lowerBound, value))
    }

    var body: some View {
        GeometryReader { geometry in
            let usableHeight = max(1, geometry.size.height - thumbHeight)
            let fraction = (clamped(value) - range.lowerBound) / (range.upperBound - range.lowerBound)
            let thumbY = thumbHeight / 2 + (1 - fraction) * usableHeight
            let trackTop = thumbHeight / 2
            let trackBottom = geometry.size.height - thumbHeight / 2

            ZStack {
                Capsule()
                    .fill(Color(uiColor: .systemGray5))
                    .frame(width: trackWidth, height: max(1, trackBottom - trackTop))
                    .position(x: geometry.size.width / 2, y: (trackTop + trackBottom) / 2)

                Capsule()
                    .fill(Color.accentColor)
                    .frame(width: trackWidth, height: max(0, trackBottom - thumbY))
                    .position(x: geometry.size.width / 2, y: (thumbY + trackBottom) / 2)

                Capsule()
                    .fill(Color(uiColor: .systemBackground))
                    .frame(width: thumbWidth, height: thumbHeight)
                    .overlay(
                        Capsule()
                            .stroke(Color(uiColor: .systemGray3), lineWidth: 1)
                    )
                    .shadow(color: .black.opacity(0.12), radius: 5, y: 2)
                    .position(x: geometry.size.width / 2, y: thumbY)
            }
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { gesture in
                        let y = min(trackBottom, max(trackTop, gesture.location.y))
                        let newFraction = 1 - ((y - trackTop) / usableHeight)
                        value = clamped(range.lowerBound + newFraction * (range.upperBound - range.lowerBound))
                    }
            )
            .accessibilityElement()
            .accessibilityLabel("Mixer volume")
            .accessibilityValue("\(Int(value.rounded())) dB")
            .accessibilityAdjustableAction { direction in
                switch direction {
                case .increment: value = clamped(value + 1)
                case .decrement: value = clamped(value - 1)
                @unknown default: break
                }
            }
        }
    }
}

private struct MixerVoiceStripView: View {
    @Binding var voice: MixerVoiceControl
    let sliderHeight: CGFloat
    let onRowChanged: (MixerVoiceControl, Double) -> Void

    var body: some View {
        VStack(alignment: .center, spacing: 10) {
            Text(voice.label)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, alignment: .center)
                .lineLimit(2)
                .frame(height: 36, alignment: .center)

            Button {
                voice.isSolo.toggle()
                if voice.isSolo { voice.isMuted = false }
                onRowChanged(voice, 0.3)
            } label: {
                HStack(spacing: 6) {
                    Text("Solo")
                    if voice.isSolo {
                        Image(systemName: "checkmark.circle.fill")
                    }
                }
                .fixedSize(horizontal: true, vertical: false)
            }
            .buttonStyle(.bordered)
            .tint(voice.isSolo ? .orange : .accentColor)

            Button {
                voice.isMuted.toggle()
                onRowChanged(voice, 0.3)
            } label: {
                HStack(spacing: 6) {
                    Text("Mute")
                    if voice.isMuted {
                        Image(systemName: "speaker.slash.fill")
                    }
                }
                .fixedSize(horizontal: true, vertical: false)
            }
            .buttonStyle(.bordered)
            .tint(voice.isMuted ? .red : .secondary)

            VStack(spacing: 4) {
                Text("\(voice.volumeDb > 0 ? "+" : "")\(Int(voice.volumeDb.rounded())) dB")
                    .font(.caption.weight(.semibold).monospacedDigit())
                    .foregroundStyle(.primary)
                    .frame(height: 18)

                MixerVerticalSlider(
                    value: Binding(
                        get: { voice.volumeDb },
                        set: { value in
                            voice.volumeDb = value
                            onRowChanged(voice, 0.06)
                        }
                    ),
                    range: -60...12
                )
                .frame(width: 36, height: sliderHeight)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 2)
        }
        .padding(10)
        .background(
            Color.white,
            in: RoundedRectangle(cornerRadius: 12)
        )
    }
}
