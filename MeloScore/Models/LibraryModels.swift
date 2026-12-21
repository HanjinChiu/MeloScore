import Foundation

/// A Setlist's storage/editing semantics. Ownership is a Library identity,
/// never a physical iPad identity.
enum SetlistMode: String, Codable, CaseIterable {
    case personal
    case sharedSnapshot
    case personalCopy
}

/// One appearance of a score inside a Setlist. A score can appear multiple
/// times; each appearance receives its own trackID and independent settings.
struct SetlistTrackInput: Identifiable, Hashable {
    var trackID: String
    var url: URL

    var id: String { trackID }

    init(trackID: String = UUID().uuidString, url: URL) {
        self.trackID = trackID
        self.url = url.standardizedFileURL
    }
}


struct ScoreFileMetadata: Hashable {
    let key: String?
    let bpm: Int?
}

/// Lightweight, cached MSCZ/MSCX metadata reader shared by the score browser
/// and Setlist summaries. MSCZ reads only the embedded MSCX member, not images,
/// sound assets, or the rest of the archive.
enum ScoreFileMetadataReader {
    private struct CacheEntry {
        let modificationDate: Date?
        let fileSize: Int?
        let metadata: ScoreFileMetadata
    }

    private static let lock = NSLock()
    private static var cache: [String: CacheEntry] = [:]

    static func read(from url: URL) -> ScoreFileMetadata {
        let normalizedURL = url.standardizedFileURL
        let ext = normalizedURL.pathExtension.lowercased()
        guard ext == "mscz" || ext == "mscx" else {
            return ScoreFileMetadata(key: nil, bpm: nil)
        }

        let values = try? normalizedURL.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey])
        let modificationDate = values?.contentModificationDate
        let fileSize = values?.fileSize
        let cacheKey = normalizedURL.path

        lock.lock()
        if let cached = cache[cacheKey],
           cached.modificationDate == modificationDate,
           cached.fileSize == fileSize {
            lock.unlock()
            return cached.metadata
        }
        lock.unlock()

        let xmlData: Data?
        if ext == "mscz" {
            if let archive = try? Data(contentsOf: normalizedURL, options: [.mappedIfSafe]),
               let files = try? NativeZIPExtractor.extract(
                    from: archive,
                    matchingFileExtensions: ["mscx"]
               ),
               let memberName = files.keys.sorted().first(where: { $0.lowercased().hasSuffix(".mscx") }) {
                xmlData = files[memberName]
            } else {
                xmlData = nil
            }
        } else {
            xmlData = try? Data(contentsOf: normalizedURL, options: [.mappedIfSafe])
        }

        let metadata: ScoreFileMetadata
        if let xmlData, let xml = String(data: xmlData, encoding: .utf8) {
            let keyValue = firstInteger(pattern: #"<concertKey>\s*(-?\d+)\s*</concertKey>"#, in: xml)
            var bpm = firstInteger(pattern: #"<text>(?:(?!</text>).)*?=\s*(\d{2,3})(?:\.\d+)?"#, in: xml)
            if bpm == nil,
               let tempo = firstDouble(pattern: #"<tempo>\s*([0-9]+(?:\.[0-9]+)?)\s*</tempo>"#, in: xml) {
                bpm = Int((tempo * 60).rounded())
            }
            metadata = ScoreFileMetadata(key: keyValue.map { keyName(for: $0) }, bpm: bpm)
        } else {
            metadata = ScoreFileMetadata(key: nil, bpm: nil)
        }

        lock.lock()
        cache[cacheKey] = CacheEntry(
            modificationDate: modificationDate,
            fileSize: fileSize,
            metadata: metadata
        )
        // Keep the cache bounded for libraries containing many imported scores.
        if cache.count > 2048 { cache.removeAll(keepingCapacity: true) }
        lock.unlock()
        return metadata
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
}

struct BrowserEntry: Identifiable, Hashable {
    let url: URL
    let isDirectory: Bool

    var id: String { url.standardizedFileURL.path }
    var displayName: String { isDirectory ? url.lastPathComponent : ScoreDisplayName.forURL(url) }
    var fileType: String { url.pathExtension.uppercased() }
    var scoreMetadata: ScoreFileMetadata? {
        guard !isDirectory, url.pathExtension.lowercased() == "mscz" else { return nil }
        return ScoreFileMetadataReader.read(from: url)
    }
}

struct FolderNode: Identifiable, Hashable {
    let url: URL
    let children: [FolderNode]

    var id: String { url.standardizedFileURL.path }
    var name: String { FolderNode.displayName(for: url) }

    /// Older imported Shared Setlists folders used `SetlistName-XXXXXXXX`.
    /// Hide only that recognised eight-hex-character suffix in the tree label;
    /// the real path remains unchanged so saved score references keep working.
    static func displayName(for url: URL) -> String {
        let rawName = url.lastPathComponent
        guard url.deletingLastPathComponent().lastPathComponent == "Shared Setlists",
              let separator = rawName.lastIndex(of: "-") else { return rawName }

        let suffix = rawName[rawName.index(after: separator)...]
        let hexCharacters = CharacterSet(charactersIn: "0123456789abcdefABCDEF")
        guard suffix.count == 8,
              suffix.unicodeScalars.allSatisfy({ hexCharacters.contains($0) }) else { return rawName }
        return String(rawName[..<separator])
    }
}

struct LibraryAlertState: Identifiable {
    enum Kind {
        case notice
        case recoveryConflict
        case emptyTrashConfirmation
        case newFolderInput
        case renameInput
        case reachedScoresLimit
    }

    let id = UUID()
    let kind: Kind
    let title: String
    let message: String?
    let conflictingNames: [String]
    let targetURL: URL?
    let targetIsDirectory: Bool
    let initialInput: String

    static func notice(_ title: String, message: String? = nil) -> LibraryAlertState {
        LibraryAlertState(
            kind: .notice,
            title: title,
            message: message,
            conflictingNames: [],
            targetURL: nil,
            targetIsDirectory: false,
            initialInput: ""
        )
    }

    static func newFolderInput() -> LibraryAlertState {
        LibraryAlertState(
            kind: .newFolderInput,
            title: "New Folder",
            message: nil,
            conflictingNames: [],
            targetURL: nil,
            targetIsDirectory: false,
            initialInput: ""
        )
    }

    static func renameInput(url: URL, isDirectory: Bool, initialInput: String) -> LibraryAlertState {
        LibraryAlertState(
            kind: .renameInput,
            title: isDirectory ? "Rename Folder" : "Rename File",
            message: nil,
            conflictingNames: [],
            targetURL: url,
            targetIsDirectory: isDirectory,
            initialInput: initialInput
        )
    }

    static func emptyTrashConfirmation() -> LibraryAlertState {
        LibraryAlertState(
            kind: .emptyTrashConfirmation,
            title: "Permanent Delete",
            message: "Are you sure empty the trash? This will permanently delete the items.",
            conflictingNames: [],
            targetURL: nil,
            targetIsDirectory: false,
            initialInput: ""
        )
    }

    static func reachedScoresLimit() -> LibraryAlertState {
        LibraryAlertState(
            kind: .reachedScoresLimit,
            title: "Reached Scores Limit",
            message: "The limit of score library in MeloScore Lite has been reached. To unlock all functions, please purchase MeloScore.",
            conflictingNames: [],
            targetURL: nil,
            targetIsDirectory: false,
            initialInput: ""
        )
    }

    static func recoveryConflict(_ names: [String]) -> LibraryAlertState {
        let details = names.joined(separator: "\n")
        return LibraryAlertState(
            kind: .recoveryConflict,
            title: "Name Conflict",
            message: "An item with the same name already exists in its original MeloScore folder.\n\n\(details)\n\nRecovering will add _1, _2, _3, and so on to the restored item name.",
            conflictingNames: names,
            targetURL: nil,
            targetIsDirectory: false,
            initialInput: ""
        )
    }
}

enum BrowserLayout: String, CaseIterable, Identifiable, Hashable {
    case list
    case thumbnails

    var id: String { rawValue }
}

enum ScoreDisplayName {
    // Some packaged/imported filenames were UTF-8 bytes mistakenly decoded as
    // CP437. Reversing that exact transformation restores the original CJK name.
    private static let cp437HighCharacters = Array("ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ".unicodeScalars)
    private static let cp437ReverseMap: [UInt32: UInt8] = Dictionary(
        uniqueKeysWithValues: cp437HighCharacters.enumerated().map { (offset, scalar) in
            (scalar.value, UInt8(offset + 128))
        }
    )

    static func correctedFilenameComponent(_ filename: String) -> String {
        let ext = URL(fileURLWithPath: filename).pathExtension
        let base = ext.isEmpty
            ? filename
            : String(filename.dropLast(ext.count + 1))
        let correctedBase = correctingCP437Mojibake(base)
        guard correctedBase != base else { return filename }
        return ext.isEmpty ? correctedBase : "\(correctedBase).\(ext)"
    }

    static func forURL(_ url: URL) -> String {
        let base = correctingCP437Mojibake(url.deletingPathExtension().lastPathComponent)
        // Build 70 imported tracks as "0001-title-<Score UUID>.ext". Hide
        // that implementation detail for existing Setlists without renaming
        // user files or changing their persisted references.
        let components = base.split(separator: "-", omittingEmptySubsequences: false)
        if components.count >= 7,
           components[0].count == 4,
           components[0].allSatisfy(\.isNumber) {
            let trailingIdentity = components.suffix(5).joined(separator: "-")
            let title = components.dropFirst().dropLast(5).joined(separator: "-")
            if UUID(uuidString: trailingIdentity) != nil, !title.isEmpty {
                return title
            }
        }
        return base
    }

    private static func correctingCP437Mojibake(_ value: String) -> String {
        var bytes: [UInt8] = []
        bytes.reserveCapacity(value.unicodeScalars.count)

        for scalar in value.unicodeScalars {
            if scalar.value < 0x80 {
                bytes.append(UInt8(scalar.value))
            } else if let byte = cp437ReverseMap[scalar.value] {
                bytes.append(byte)
            } else {
                return value
            }
        }

        guard let decoded = String(data: Data(bytes), encoding: .utf8),
              decoded != value,
              containsCJK(decoded) else {
            return value
        }
        return decoded
    }

    private static func containsCJK(_ value: String) -> Bool {
        value.unicodeScalars.contains { scalar in
            let code = scalar.value
            return (0x3400...0x4DBF).contains(code)
                || (0x4E00...0x9FFF).contains(code)
                || (0xF900...0xFAFF).contains(code)
                || (0x20000...0x2FA1F).contains(code)
        }
    }
}
