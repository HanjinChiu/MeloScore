import Foundation

/// MSCZ ZIP reader using Foundation and the system zlib implementation only.
/// Supports the ZIP methods used by MuseScore files: Stored (0) and Deflate (8).
enum NativeZIPExtractor {
    enum ExtractionError: LocalizedError {
        case invalidArchive, unsupportedZIP64, encryptedEntry(String), unsupportedCompression(String),
             unsafePath(String), sizeLimitExceeded, corruptEntry(String), missingScoreXML
        var errorDescription: String? {
            switch self {
            case .invalidArchive: return "The ZIP archive is invalid or incomplete."
            case .unsupportedZIP64: return "This ZIP archive uses ZIP64, which is not supported by this reader yet."
            case .encryptedEntry(let name): return "Encrypted ZIP entry is not supported: \(name)"
            case .unsupportedCompression(let name): return "Unsupported compression method in: \(name)"
            case .unsafePath(let name): return "Unsafe path in ZIP archive: \(name)"
            case .sizeLimitExceeded: return "The ZIP archive exceeds the safe extraction size limit."
            case .corruptEntry(let name): return "The ZIP archive contains a damaged file: \(name)"
            case .missingScoreXML: return "No MSCX score file was found in the MSCZ archive."
            }
        }
    }

    private struct Entry {
        let name: String
        let method: UInt16
        let flags: UInt16
        let crc: UInt32
        let compressedSize: Int
        let uncompressedSize: Int
        let localOffset: Int
    }

    /// Checks the ZIP central directory only. No file payload is decompressed by this method.
    /// This lets the library reject archives that contain no supported score/document types
    /// before spending time or memory extracting them.
    static func containsFiles(from archive: Data, matchingFileExtensions extensions: Set<String>) throws -> Bool {
        guard archive.count >= 22 else { throw ExtractionError.invalidArchive }
        let eocd = try findEndOfCentralDirectory(in: archive)
        let disk = u16(archive, eocd + 4), centralDisk = u16(archive, eocd + 6)
        let diskEntries = u16(archive, eocd + 8), totalEntries = u16(archive, eocd + 10)
        let centralSize = Int(u32(archive, eocd + 12)), centralOffset = Int(u32(archive, eocd + 16))
        if diskEntries == UInt16.max || totalEntries == UInt16.max || centralSize == Int(UInt32.max) || centralOffset == Int(UInt32.max) {
            throw ExtractionError.unsupportedZIP64
        }
        guard disk == 0, centralDisk == 0, diskEntries == totalEntries,
              centralOffset >= 0, centralSize >= 0, centralOffset + centralSize <= archive.count else {
            throw ExtractionError.invalidArchive
        }

        var cursor = centralOffset
        for _ in 0..<totalEntries {
            guard cursor + 46 <= archive.count, u32(archive, cursor) == 0x02014b50 else {
                throw ExtractionError.invalidArchive
            }
            let nameLength = Int(u16(archive, cursor + 28))
            let extraLength = Int(u16(archive, cursor + 30))
            let commentLength = Int(u16(archive, cursor + 32))
            let nameStart = cursor + 46
            guard nameStart + nameLength + extraLength + commentLength <= archive.count,
                  let name = String(data: archive.subdata(in: nameStart..<(nameStart + nameLength)), encoding: .utf8) else {
                throw ExtractionError.invalidArchive
            }
            cursor = nameStart + nameLength + extraLength + commentLength
            guard extensions.contains(URL(fileURLWithPath: name).pathExtension.lowercased()) else { continue }
            guard let normalizedName = try normalizedEntryPath(name),
                  !normalizedName.split(separator: "/").contains(where: { $0.hasPrefix(".") }) else { continue }
            return true
        }
        return false
    }

    static func extract(
        from archive: Data,
        requireScoreXML: Bool = true,
        matchingFileExtensions: Set<String>? = nil,
        progress: ((Double) -> Void)? = nil
    ) throws -> [String: Data] {
        guard archive.count >= 22 else { throw ExtractionError.invalidArchive }
        let eocd = try findEndOfCentralDirectory(in: archive)
        let disk = u16(archive, eocd + 4), centralDisk = u16(archive, eocd + 6)
        let diskEntries = u16(archive, eocd + 8), totalEntries = u16(archive, eocd + 10)
        let centralSize = Int(u32(archive, eocd + 12)), centralOffset = Int(u32(archive, eocd + 16))
        if diskEntries == UInt16.max || totalEntries == UInt16.max || centralSize == Int(UInt32.max) || centralOffset == Int(UInt32.max) { throw ExtractionError.unsupportedZIP64 }
        guard disk == 0, centralDisk == 0, diskEntries == totalEntries,
              centralOffset >= 0, centralSize >= 0, centralOffset + centralSize <= archive.count else { throw ExtractionError.invalidArchive }

        var entries: [Entry] = []
        var cursor = centralOffset
        var totalExpanded = 0
        for _ in 0..<totalEntries {
            guard cursor + 46 <= archive.count, u32(archive, cursor) == 0x02014b50 else { throw ExtractionError.invalidArchive }
            let flags = u16(archive, cursor + 8), method = u16(archive, cursor + 10)
            let crc = u32(archive, cursor + 16)
            let compressed = Int(u32(archive, cursor + 20)), expanded = Int(u32(archive, cursor + 24))
            let nameLength = Int(u16(archive, cursor + 28)), extraLength = Int(u16(archive, cursor + 30)), commentLength = Int(u16(archive, cursor + 32))
            let localOffset = Int(u32(archive, cursor + 42))
            let nameStart = cursor + 46
            guard nameStart + nameLength + extraLength + commentLength <= archive.count else { throw ExtractionError.invalidArchive }
            guard let name = String(data: archive.subdata(in: nameStart..<(nameStart + nameLength)), encoding: .utf8) else { throw ExtractionError.invalidArchive }
            if compressed == Int(UInt32.max) || expanded == Int(UInt32.max) || localOffset == Int(UInt32.max) { throw ExtractionError.unsupportedZIP64 }
            cursor = nameStart + nameLength + extraLength + commentLength
            let entryName: String
            if let matchingFileExtensions {
                guard matchingFileExtensions.contains(URL(fileURLWithPath: name).pathExtension.lowercased()) else {
                    continue
                }
                guard let normalizedName = try normalizedEntryPath(name),
                      !normalizedName.split(separator: "/").contains(where: { $0.hasPrefix(".") }) else { continue }
                entryName = normalizedName
            } else {
                // Preserve the original MSCZ extraction path handling.
                if name.hasSuffix("/") { continue }
                guard !name.hasPrefix("/"), !name.contains("\\"), !name.contains(":"),
                      name.split(separator: "/", omittingEmptySubsequences: false).allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." }) else {
                    throw ExtractionError.unsafePath(name)
                }
                entryName = name
            }
            if flags & 0x1 != 0 { throw ExtractionError.encryptedEntry(entryName) }
            guard expanded <= 128 * 1024 * 1024 else { throw ExtractionError.sizeLimitExceeded }
            totalExpanded += expanded
            guard totalExpanded <= 512 * 1024 * 1024 else { throw ExtractionError.sizeLimitExceeded }
            entries.append(Entry(name: entryName, method: method, flags: flags, crc: crc, compressedSize: compressed, uncompressedSize: expanded, localOffset: localOffset))
        }

        var result: [String: Data] = [:]
        result.reserveCapacity(entries.count)
        for (entryIndex, entry) in entries.enumerated() {
            let offset = entry.localOffset
            guard offset + 30 <= archive.count, u32(archive, offset) == 0x04034b50 else { throw ExtractionError.invalidArchive }
            let localNameLength = Int(u16(archive, offset + 26)), localExtraLength = Int(u16(archive, offset + 28))
            let dataStart = offset + 30 + localNameLength + localExtraLength
            let dataEnd = dataStart + entry.compressedSize
            guard dataStart >= 0, dataEnd >= dataStart, dataEnd <= archive.count else { throw ExtractionError.invalidArchive }
            let compressed = archive.subdata(in: dataStart..<dataEnd)
            let output: Data
            switch entry.method {
            case 0:
                guard compressed.count == entry.uncompressedSize else { throw ExtractionError.corruptEntry(entry.name) }
                output = compressed
            case 8:
                var bytes = Data(count: entry.uncompressedSize)
                let outputSize = bytes.count
                let inputSize = compressed.count
                let status = compressed.withUnsafeBytes { source in
                    bytes.withUnsafeMutableBytes { destination in
                        ssl_inflate_raw(source.bindMemory(to: UInt8.self).baseAddress, inputSize,
                                        destination.bindMemory(to: UInt8.self).baseAddress, outputSize)
                    }
                }
                guard status == 0 else { throw ExtractionError.corruptEntry(entry.name) }
                output = bytes
            default:
                throw ExtractionError.unsupportedCompression(entry.name)
            }
            let actualCRC = output.withUnsafeBytes { buffer in
                ssl_crc32(buffer.bindMemory(to: UInt8.self).baseAddress, output.count)
            }
            guard actualCRC == entry.crc else { throw ExtractionError.corruptEntry(entry.name) }
            guard result[entry.name] == nil else { throw ExtractionError.invalidArchive }
            result[entry.name] = output
            progress?(Double(entryIndex + 1) / Double(max(1, entries.count)))
        }
        if entries.isEmpty { progress?(1) }
        if requireScoreXML {
            guard result.keys.contains(where: { !$0.contains("/") && $0.lowercased().hasSuffix(".mscx") }) else { throw ExtractionError.missingScoreXML }
        }
        return result
    }

    /// Normalizes harmless leading/current-directory segments while rejecting
    /// absolute paths, parent traversal, empty components and platform separators.
    private static func normalizedEntryPath(_ name: String) throws -> String? {
        guard !name.hasSuffix("/") else { return nil }
        guard !name.hasPrefix("/"), !name.contains("\\"), !name.contains(":") else {
            throw ExtractionError.unsafePath(name)
        }
        let rawComponents = name.split(separator: "/", omittingEmptySubsequences: false)
        guard !rawComponents.isEmpty else { return nil }
        var components: [String] = []
        components.reserveCapacity(rawComponents.count)
        for component in rawComponents {
            if component == "." { continue }
            guard !component.isEmpty, component != ".." else {
                throw ExtractionError.unsafePath(name)
            }
            components.append(String(component))
        }
        guard !components.isEmpty else { return nil }
        return components.joined(separator: "/")
    }

    private static func findEndOfCentralDirectory(in data: Data) throws -> Int {
        let lower = max(0, data.count - 65_557)
        if data.count < 22 { throw ExtractionError.invalidArchive }
        for offset in stride(from: data.count - 22, through: lower, by: -1) {
            if u32(data, offset) == 0x06054b50 {
                let commentLength = Int(u16(data, offset + 20))
                if offset + 22 + commentLength == data.count { return offset }
            }
        }
        throw ExtractionError.invalidArchive
    }

    private static func u16(_ data: Data, _ offset: Int) -> UInt16 {
        UInt16(data[offset]) | (UInt16(data[offset + 1]) << 8)
    }
    private static func u32(_ data: Data, _ offset: Int) -> UInt32 {
        UInt32(data[offset]) | (UInt32(data[offset + 1]) << 8) | (UInt32(data[offset + 2]) << 16) | (UInt32(data[offset + 3]) << 24)
    }
}
