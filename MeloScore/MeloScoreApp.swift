import SwiftUI
import UIKit

/// Retains incoming score/document URLs until the SwiftUI browser is ready to
/// consume them. This also bridges document-open requests delivered while
/// the app is still launching.
@MainActor
final class IncomingDocumentRouter: ObservableObject {
    struct Request: Identifiable {
        let id: UUID
        let url: URL
    }

    static let shared = IncomingDocumentRouter()

    @Published private(set) var request: Request?
    private var mostRecentURLKey: String?
    private var mostRecentReceiveDate: Date?
    private static let supportedExtensions: Set<String> = [
        "mscz", "mscx", "pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff", "zip", "msset"
    ]

    private init() {}

    static func supports(_ url: URL) -> Bool {
        url.isFileURL && supportedExtensions.contains(url.pathExtension.lowercased())
    }

    func receive(_ url: URL) {
        guard Self.supports(url) else { return }

        // iPadOS can deliver the same document through both the application
        // delegate and SwiftUI's onOpenURL. Ignore that duplicate hand-off.
        let key = url.standardizedFileURL.path
        if mostRecentURLKey == key,
           let mostRecentReceiveDate,
           Date().timeIntervalSince(mostRecentReceiveDate) < 0.75 {
            return
        }

        mostRecentURLKey = key
        mostRecentReceiveDate = Date()
        request = Request(id: UUID(), url: url)
    }

    func clear(_ requestID: UUID) {
        guard request?.id == requestID else { return }
        request = nil
    }
}

/// Receives supported score and document files selected from Files, Mail,
/// WhatsApp and other document providers before the SwiftUI view hierarchy
/// has necessarily appeared.
@MainActor
final class DocumentOpeningApplicationDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        open url: URL,
        options: [UIApplication.OpenURLOptionsKey: Any] = [:]
    ) -> Bool {
        guard IncomingDocumentRouter.supports(url) else { return false }
        IncomingDocumentRouter.shared.receive(url)
        return true
    }

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        if let url = launchOptions?[.url] as? URL,
           IncomingDocumentRouter.supports(url) {
            IncomingDocumentRouter.shared.receive(url)
        }
        return true
    }
}

@main
struct MeloScoreApp: App {
    @UIApplicationDelegateAdaptor(DocumentOpeningApplicationDelegate.self) private var appDelegate
    @StateObject private var accessController: LibraryAccessController
    @StateObject private var library: ScoreLibraryStore
    @StateObject private var fontLibrary = FontLibraryStore.shared
    @StateObject private var setlistLibrary: SetlistLibraryStore
    @StateObject private var incomingDocumentRouter = IncomingDocumentRouter.shared

    init() {
        let accessController = LibraryAccessController()
        let library = ScoreLibraryStore(accessController: accessController)
        let setlistLibrary = SetlistLibraryStore(scoreLibraryStore: library)
        _accessController = StateObject(wrappedValue: accessController)
        _library = StateObject(wrappedValue: library)
        _setlistLibrary = StateObject(wrappedValue: setlistLibrary)
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(accessController)
                .environmentObject(library)
                .environmentObject(fontLibrary)
                .environmentObject(setlistLibrary)
                .environmentObject(incomingDocumentRouter)
        }
    }
}
