import Foundation
import Combine
import CoreText

/// User-selectable fallback typefaces used for score titles, credits and lyrics.
enum ScoreFallbackFont: String, CaseIterable, Identifiable {
    case edwin = "Edwin"
    case rounded = "jf open 粉圓 2.1"

    var id: String { rawValue }
    var familyName: String { rawValue }

    var displayName: String {
        switch self {
        case .edwin: return "Edwin"
        case .rounded: return "粉圓體"
        }
    }

    var previewFontName: String {
        switch self {
        case .edwin: return "Edwin-Roman"
        case .rounded: return "jf-openhuninn-2.1"
        }
    }

    var description: String {
        switch self {
        case .edwin: return "MuseScore-style serif typeface"
        case .rounded: return "Rounded Traditional Chinese typeface"
        }
    }
}

struct UploadedScoreFont: Codable, Identifiable, Equatable {
    let id: String
    let fileName: String
    let familyName: String
    let postScriptName: String
    let isBold: Bool
    let isItalic: Bool

    var styleDescription: String {
        switch (isBold, isItalic) {
        case (true, true): return "Bold Italic"
        case (true, false): return "Bold"
        case (false, true): return "Italic"
        default: return "Regular"
        }
    }

    var fileExtension: String {
        URL(fileURLWithPath: fileName).pathExtension.uppercased()
    }
}

@MainActor
final class FontLibraryStore: ObservableObject {
    static let shared = FontLibraryStore()

    @Published var selectedFallbackFont: ScoreFallbackFont {
        didSet {
            UserDefaults.standard.set(selectedFallbackFont.rawValue, forKey: Self.fallbackPreferenceKey)
        }
    }
    @Published private(set) var uploadedFonts: [UploadedScoreFont] = []
    @Published var lastError: String?

    let fontsDirectory: URL

    private static let fallbackPreferenceKey = "MeloScore.FallbackFont"
    private static let uploadedFontsKey = "MeloScore.UploadedFonts"

    private init() {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        fontsDirectory = appSupport
            .appendingPathComponent("MeloScore", isDirectory: true)
            .appendingPathComponent("UserFonts", isDirectory: true)

        try? FileManager.default.createDirectory(at: fontsDirectory, withIntermediateDirectories: true)

        let storedFallback = UserDefaults.standard.string(forKey: Self.fallbackPreferenceKey)
        selectedFallbackFont = ScoreFallbackFont(rawValue: storedFallback ?? "") ?? .rounded
        loadUploadedFonts()
    }

    func selectFallbackFont(_ font: ScoreFallbackFont) {
        selectedFallbackFont = font
    }

    func importFonts(from urls: [URL]) {
        lastError = nil
        var messages: [String] = []
        var changed = false

        for sourceURL in urls {
            let hasScopedAccess = sourceURL.startAccessingSecurityScopedResource()
            defer {
                if hasScopedAccess { sourceURL.stopAccessingSecurityScopedResource() }
            }

            do {
                let ext = sourceURL.pathExtension.lowercased()
                guard ext == "ttf" || ext == "otf" else {
                    throw FontLibraryError.unsupportedFormat(sourceURL.lastPathComponent)
                }

                let metadata = try Self.readFontMetadata(from: sourceURL)
                let storedFileName = UUID().uuidString + "." + ext
                let destinationURL = fontsDirectory.appendingPathComponent(storedFileName, isDirectory: false)
                try FileManager.default.copyItem(at: sourceURL, to: destinationURL)

                let font = UploadedScoreFont(
                    id: UUID().uuidString,
                    fileName: storedFileName,
                    familyName: metadata.family,
                    postScriptName: metadata.postScript,
                    isBold: metadata.isBold,
                    isItalic: metadata.isItalic
                )
                uploadedFonts.append(font)
                changed = true
            } catch {
                messages.append("\(sourceURL.lastPathComponent): \(error.localizedDescription)")
            }
        }

        if changed {
            uploadedFonts.sort {
                let familyOrder = $0.familyName.localizedCaseInsensitiveCompare($1.familyName)
                if familyOrder == .orderedSame {
                    return $0.styleDescription.localizedCaseInsensitiveCompare($1.styleDescription) == .orderedAscending
                }
                return familyOrder == .orderedAscending
            }
            saveUploadedFonts()
        }
        if !messages.isEmpty {
            lastError = messages.joined(separator: "\n")
        }
    }

    func deleteFonts(at offsets: IndexSet) {
        let targets = offsets.compactMap { uploadedFonts.indices.contains($0) ? uploadedFonts[$0] : nil }
        for font in targets {
            let fileURL = fontsDirectory.appendingPathComponent(font.fileName)
            try? FileManager.default.removeItem(at: fileURL)
        }
        for index in offsets.sorted(by: >) where uploadedFonts.indices.contains(index) {
            uploadedFonts.remove(at: index)
        }
        saveUploadedFonts()
    }

    func clearError() {
        lastError = nil
    }

    /// JSON-safe configuration injected into the score viewer before its page loads.
    var webViewerConfiguration: [String: Any] {
        [
            "fallbackFamily": selectedFallbackFont.familyName,
            "uploadedFonts": uploadedFonts.map { font in
                [
                    "family": font.familyName,
                    "url": "user-fonts/\(font.fileName)",
                    "bold": font.isBold,
                    "italic": font.isItalic
                ] as [String: Any]
            }
        ]
    }

    private func loadUploadedFonts() {
        guard let data = UserDefaults.standard.data(forKey: Self.uploadedFontsKey),
              let saved = try? JSONDecoder().decode([UploadedScoreFont].self, from: data) else {
            uploadedFonts = []
            return
        }
        uploadedFonts = saved.filter {
            FileManager.default.fileExists(atPath: fontsDirectory.appendingPathComponent($0.fileName).path)
        }
        if uploadedFonts.count != saved.count { saveUploadedFonts() }
    }

    private func saveUploadedFonts() {
        guard let data = try? JSONEncoder().encode(uploadedFonts) else { return }
        UserDefaults.standard.set(data, forKey: Self.uploadedFontsKey)
    }

    private static func readFontMetadata(from url: URL) throws -> (family: String, postScript: String, isBold: Bool, isItalic: Bool) {
        guard let descriptors = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor],
              let descriptor = descriptors.first,
              let family = CTFontDescriptorCopyAttribute(descriptor, kCTFontFamilyNameAttribute) as? String,
              !family.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw FontLibraryError.invalidFont(url.lastPathComponent)
        }

        let postScript = (CTFontDescriptorCopyAttribute(descriptor, kCTFontNameAttribute) as? String) ?? family
        let font = CTFontCreateWithFontDescriptor(descriptor, 0, nil)
        let traits = CTFontGetSymbolicTraits(font)
        return (
            family: family,
            postScript: postScript,
            isBold: traits.contains(.traitBold),
            isItalic: traits.contains(.traitItalic)
        )
    }
}

private enum FontLibraryError: LocalizedError {
    case unsupportedFormat(String)
    case invalidFont(String)

    var errorDescription: String? {
        switch self {
        case .unsupportedFormat(let name):
            return "\(name) is not a supported font file. Please choose a .ttf or .otf file."
        case .invalidFont(let name):
            return "\(name) could not be read as a valid TrueType or OpenType font."
        }
    }
}
