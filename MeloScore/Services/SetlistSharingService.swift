import Foundation
import CryptoKit
import UniformTypeIdentifiers
import PencilKit
import UIKit
import CoreGraphics

/// Cross-platform, offline Setlist bundle format. The archive contains no
/// device-specific paths; all references inside the manifest are relative ZIP paths.
enum SetlistSharingService {
    static let formatIdentifier = "com.app.cch.meloscore.setlistbundle"
    static let currentSchemaVersion = 2
    static let portableHandwritingFormat = "com.app.cch.meloscore.handwriting-strokes"
    static let portableHandwritingSchemaVersion = 1
    static let supportedScoreExtensions: Set<String> = [
        "mscz", "mscx", "pdf", "png", "jpg", "jpeg", "gif", "heic", "tif", "tiff"
    ]

    struct DisplaySettings: Codable {
        var rotationDegrees: Double
        var brightness: Double
        var contrast: Double
        var zoomScale: Double
        var panX: Double
        var panY: Double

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

        // Keep older Setlist bundles readable when they do not contain zoom/pan values.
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

    struct Track: Codable {
        /// Setlist occurrence identity. Two appearances of the same file have different values.
        var scoreID: String
        /// Library-wide source Score identity. Repeated occurrences share this value.
        var libraryScoreID: String? = nil
        var sequence: Int
        var displayName: String
        var filePath: String
        var fileType: String
        var sha256: String
        var originalKeySignature: Int?
        var savedTranspositionSemitones: Int
        var displaySettings: DisplaySettings?
    }

    struct Annotation: Codable {
        var scoreID: String
        var page: Int
        var filePath: String
        var mimeType: String
        var sha256: String
        var scoreSHA256: String
    }

    struct EditableAnnotation: Codable {
        var scoreID: String
        var page: Int
        // Optional Apple-native representation. Android and other platforms may
        // omit it and use the platform-neutral Stroke JSON as the source of truth.
        var nativeFilePath: String?
        var nativeSHA256: String?
        var portableFilePath: String
        var portableSHA256: String
        var backgroundFilePath: String? = nil
        var backgroundSHA256: String? = nil
        var scoreSHA256: String
    }

    struct Manifest: Codable {
        var format: String
        var schemaVersion: Int
        var sourceSetlistID: String
        var ownerLibraryID: String? = nil
        var setlistName: String
        var revisionID: String
        var createdAt: String
        var includesLeaderAnnotations: Bool
        var tracks: [Track]
        var annotations: [Annotation]
        // Optional so Build 70–75 schema-v1 bundles remain readable.
        var editableAnnotations: [EditableAnnotation]? = nil
    }

    struct PortablePoint2D: Codable {
        var x: Double
        var y: Double
    }

    struct PortableColor: Codable {
        var red: Double
        var green: Double
        var blue: Double
        var alpha: Double
    }

    struct PortableStrokePoint: Codable {
        var x: Double
        var y: Double
        var timeOffset: Double
        var sizeWidth: Double
        var sizeHeight: Double
        var opacity: Double
        var force: Double
        var azimuth: Double
        var altitude: Double
    }

    struct PortablePathCommand: Codable {
        var type: String
        var points: [PortablePoint2D]
    }

    struct PortableStroke: Codable {
        var id: String
        var brush: String
        var color: PortableColor
        var creationTimeUnixSeconds: Double
        var transform: [Double] // a, b, c, d, tx-normalized, ty-normalized
        var points: [PortableStrokePoint]
        var clippingMask: [PortablePathCommand]
    }

    struct PortableHandwritingDocument: Codable {
        var format: String
        var schemaVersion: Int
        var coordinateSpace: PortablePoint2D // width and height in points
        var strokes: [PortableStroke]
    }

    struct AnnotationPayload {
        var scoreID: String
        var page: Int
        var pngData: Data
        var nativeDrawingData: Data?
        var portableDrawingData: Data?
        var backgroundPNGData: Data? = nil
        var scoreSHA256: String
    }

    struct SharedHandwritingPagePayload {
        var drawingData: Data?
        var portableDrawingData: Data?
        var pngData: Data?
        var backgroundPNGData: Data? = nil
    }

    struct SharedAnnotationIndex: Codable {
        var schemaVersion: Int
        var scoreChecksums: [String: String]
    }

    struct Preview {
        let setlistName: String
        let trackCount: Int
        let annotationCount: Int
        let includesLeaderAnnotations: Bool
    }

    struct DecodedBundle {
        let manifest: Manifest
        let files: [String: Data]
        var preview: Preview {
            Preview(
                setlistName: manifest.setlistName,
                trackCount: manifest.tracks.count,
                annotationCount: manifest.annotations.count,
                includesLeaderAnnotations: manifest.includesLeaderAnnotations
            )
        }
    }

    enum BundleError: LocalizedError {
        case invalidBundle(String)
        case unsupportedSchema(Int)
        case missingScore(String)
        case couldNotWrite
        case noTracks

        var errorDescription: String? {
            switch self {
            case .invalidBundle(let reason): return "This Setlist bundle is invalid: \(reason)"
            case .unsupportedSchema(let version): return "This Setlist bundle uses an unsupported format version (\(version))."
            case .missingScore(let name): return "The score file is missing or unavailable: \(name)"
            case .couldNotWrite: return "The Setlist bundle could not be written. Check available storage and try again."
            case .noTracks: return "This Setlist has no available score files to share."
            }
        }
    }

    static func makeManifest(
        setlistID: String,
        ownerLibraryID: String? = nil,
        setlistName: String,
        tracks: [(scoreID: String, libraryScoreID: String, displayName: String, fileType: String, originalKey: Int?, savedOffset: Int, displaySettings: DisplaySettings?, data: Data)],
        annotationRecords: [AnnotationPayload],
        includeAnnotations: Bool
    ) throws -> (Manifest, [String: Data]) {
        guard !tracks.isEmpty else { throw BundleError.noTracks }
        var files: [String: Data] = [:]
        var manifestTracks: [Track] = []
        for (index, item) in tracks.enumerated() {
            let ext = item.fileType.lowercased()
            guard supportedScoreExtensions.contains(ext) else {
                throw BundleError.invalidBundle("Unsupported score type .\(ext).")
            }
            let path = String(format: "Scores/%03d-%@.%@", index + 1, String(item.scoreID.prefix(8)), ext)
            let digest = sha256(item.data)
            files[path] = item.data
            manifestTracks.append(Track(
                scoreID: item.scoreID,
                libraryScoreID: item.libraryScoreID,
                sequence: index,
                displayName: item.displayName,
                filePath: path,
                fileType: ext,
                sha256: digest,
                originalKeySignature: item.originalKey,
                savedTranspositionSemitones: max(-11, min(11, item.savedOffset)),
                displaySettings: item.displaySettings
            ))
        }

        var manifestAnnotations: [Annotation] = []
        var manifestEditableAnnotations: [EditableAnnotation] = []
        if includeAnnotations {
            for item in annotationRecords.sorted(by: { ($0.scoreID, $0.page) < ($1.scoreID, $1.page) }) {
                guard manifestTracks.contains(where: { $0.scoreID == item.scoreID }), item.page > 0 else { continue }
                let pageRoot = "Annotations/\(item.scoreID)/page-\(item.page)"
                let pngPath = pageRoot + ".png"
                files[pngPath] = item.pngData
                manifestAnnotations.append(Annotation(
                    scoreID: item.scoreID,
                    page: item.page,
                    filePath: pngPath,
                    mimeType: "image/png",
                    sha256: sha256(item.pngData),
                    scoreSHA256: item.scoreSHA256
                ))

                if let portableData = item.portableDrawingData {
                    let portablePath = pageRoot + ".strokes.json"
                    files[portablePath] = portableData
                    var nativePath: String?
                    var nativeDigest: String?
                    if let nativeData = item.nativeDrawingData {
                        let path = pageRoot + ".drawing"
                        files[path] = nativeData
                        nativePath = path
                        nativeDigest = sha256(nativeData)
                    }
                    var backgroundPath: String?
                    var backgroundDigest: String?
                    if let backgroundData = item.backgroundPNGData {
                        let path = pageRoot + ".background.png"
                        files[path] = backgroundData
                        backgroundPath = path
                        backgroundDigest = sha256(backgroundData)
                    }
                    manifestEditableAnnotations.append(EditableAnnotation(
                        scoreID: item.scoreID,
                        page: item.page,
                        nativeFilePath: nativePath,
                        nativeSHA256: nativeDigest,
                        portableFilePath: portablePath,
                        portableSHA256: sha256(portableData),
                        backgroundFilePath: backgroundPath,
                        backgroundSHA256: backgroundDigest,
                        scoreSHA256: item.scoreSHA256
                    ))
                }
            }
        }

        let timestamp = ISO8601DateFormatter().string(from: Date())
        let manifest = Manifest(
            format: formatIdentifier,
            schemaVersion: currentSchemaVersion,
            sourceSetlistID: setlistID,
            ownerLibraryID: ownerLibraryID,
            setlistName: setlistName,
            revisionID: UUID().uuidString,
            createdAt: timestamp,
            includesLeaderAnnotations: includeAnnotations && !manifestAnnotations.isEmpty,
            tracks: manifestTracks,
            annotations: manifestAnnotations,
            editableAnnotations: manifestEditableAnnotations
        )
        return (manifest, files)
    }

    static func writeBundle(manifest: Manifest, files: [String: Data]) throws -> URL {
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            let manifestData = try encoder.encode(manifest)
            var archiveFiles = files
            archiveFiles["manifest.json"] = manifestData
            let archive = try StoredZIPWriter.archive(files: archiveFiles)

            let exportRoot = FileManager.default.temporaryDirectory
                .appendingPathComponent("MeloScore-Setlist-Exports", isDirectory: true)
            // Keep the shared file's visible name clean (Setlist Title.MSSET).
            // A unique parent directory prevents concurrent/repeated exports from
            // overwriting a bundle that may still be presented by the share sheet.
            let exportDirectory = exportRoot.appendingPathComponent(UUID().uuidString, isDirectory: true)
            try FileManager.default.createDirectory(at: exportDirectory, withIntermediateDirectories: true)
            let safeName = safeFilename(manifest.setlistName)
            let destination = exportDirectory.appendingPathComponent("\(safeName).MSSET")
            try archive.write(to: destination, options: .atomic)
            return destination
        } catch let error as BundleError {
            throw error
        } catch {
            throw BundleError.couldNotWrite
        }
    }

    static func preview(from url: URL) throws -> Preview {
        try readBundle(from: url).preview
    }

    static func readBundle(from url: URL) throws -> DecodedBundle {
        let attributes = try FileManager.default.attributesOfItem(atPath: url.path)
        guard let fileSize = (attributes[.size] as? NSNumber)?.uint64Value,
              fileSize <= UInt64(520 * 1024 * 1024) else {
            throw BundleError.invalidBundle("The Setlist bundle is too large to import safely.")
        }
        let archiveData = try Data(contentsOf: url, options: [.mappedIfSafe])
        let extracted: [String: Data]
        do {
            extracted = try NativeZIPExtractor.extract(from: archiveData, requireScoreXML: false)
        } catch {
            throw BundleError.invalidBundle(error.localizedDescription)
        }
        guard let manifestData = extracted["manifest.json"] else {
            throw BundleError.invalidBundle("manifest.json was not found.")
        }
        let manifest: Manifest
        do {
            manifest = try JSONDecoder().decode(Manifest.self, from: manifestData)
        } catch {
            throw BundleError.invalidBundle("manifest.json could not be read.")
        }
        guard manifest.format == formatIdentifier else {
            throw BundleError.invalidBundle("The file is not a MeloScore Setlist bundle.")
        }
        guard (1...currentSchemaVersion).contains(manifest.schemaVersion) else {
            throw BundleError.unsupportedSchema(manifest.schemaVersion)
        }
        guard !manifest.setlistName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              manifest.setlistName.count <= 255,
              UUID(uuidString: manifest.sourceSetlistID) != nil,
              UUID(uuidString: manifest.revisionID) != nil,
              !manifest.tracks.isEmpty, manifest.tracks.count <= 5_000,
              manifest.annotations.count <= 20_000,
              (manifest.editableAnnotations?.count ?? 0) <= 20_000 else {
            throw BundleError.invalidBundle("Setlist metadata or score list is invalid.")
        }

        let sortedTracks = manifest.tracks.sorted { $0.sequence < $1.sequence }
        guard sortedTracks.map(\.sequence) == Array(0..<sortedTracks.count),
              Set(sortedTracks.map(\.scoreID)).count == sortedTracks.count,
              sortedTracks.allSatisfy({ UUID(uuidString: $0.scoreID) != nil && $0.displayName.count <= 255 }) else {
            throw BundleError.invalidBundle("Score IDs or sequence numbers are duplicated or invalid.")
        }

        var referencedPaths: Set<String> = ["manifest.json"]
        for track in sortedTracks {
            let ext = track.fileType.lowercased()
            guard supportedScoreExtensions.contains(ext), track.filePath.lowercased().hasSuffix(".\(ext)"),
                  isSafeRelativePath(track.filePath), track.filePath.hasPrefix("Scores/"),
                  (track.originalKeySignature.map { (-7...7).contains($0) } ?? true),
                  (-11...11).contains(track.savedTranspositionSemitones),
                  validDisplaySettings(track.displaySettings) else {
                throw BundleError.invalidBundle("A score entry contains an unsafe path or unsupported file type.")
            }
            guard referencedPaths.insert(track.filePath).inserted,
                  let data = extracted[track.filePath], sha256(data) == track.sha256 else {
                throw BundleError.invalidBundle("A score file is missing, duplicated, or failed its checksum: \(track.displayName)")
            }
        }

        let scoreIDs = Set(sortedTracks.map(\.scoreID))
        for annotation in manifest.annotations {
            let expectedAnnotationPath = "Annotations/\(annotation.scoreID)/page-\(annotation.page).png"
            guard scoreIDs.contains(annotation.scoreID), annotation.page > 0,
                  isSafeRelativePath(annotation.filePath), annotation.filePath == expectedAnnotationPath,
                  annotation.mimeType == "image/png",
                  referencedPaths.insert(annotation.filePath).inserted,
                  let data = extracted[annotation.filePath], sha256(data) == annotation.sha256,
                  let score = sortedTracks.first(where: { $0.scoreID == annotation.scoreID }),
                  annotation.scoreSHA256 == score.sha256 else {
                throw BundleError.invalidBundle("A leader annotation is invalid or does not match its score.")
            }
        }
        var editableKeys: Set<String> = []
        for editable in manifest.editableAnnotations ?? [] {
            let key = "\(editable.scoreID):\(editable.page)"
            let expectedRoot = "Annotations/\(editable.scoreID)/page-\(editable.page)"
            guard manifest.schemaVersion >= 2,
                  scoreIDs.contains(editable.scoreID), editable.page > 0,
                  editableKeys.insert(key).inserted,
                  editable.portableFilePath == expectedRoot + ".strokes.json",
                  isSafeRelativePath(editable.portableFilePath),
                  referencedPaths.insert(editable.portableFilePath).inserted,
                  let portableData = extracted[editable.portableFilePath],
                  sha256(portableData) == editable.portableSHA256,
                  let portable = try? JSONDecoder().decode(PortableHandwritingDocument.self, from: portableData),
                  validatePortableHandwriting(portable),
                  let score = sortedTracks.first(where: { $0.scoreID == editable.scoreID }),
                  editable.scoreSHA256 == score.sha256,
                  manifest.annotations.contains(where: { $0.scoreID == editable.scoreID && $0.page == editable.page }) else {
                throw BundleError.invalidBundle("An editable handwriting layer is invalid, incomplete, or does not match its score.")
            }
            // A native .drawing file is optional. If either native field is present,
            // both its relative path and checksum must be valid and the payload must decode.
            if let nativePath = editable.nativeFilePath, let nativeChecksum = editable.nativeSHA256 {
                guard nativePath == expectedRoot + ".drawing",
                      isSafeRelativePath(nativePath),
                      referencedPaths.insert(nativePath).inserted,
                      let nativeData = extracted[nativePath],
                      sha256(nativeData) == nativeChecksum,
                      (try? PKDrawing(data: nativeData)) != nil else {
                    throw BundleError.invalidBundle("The native handwriting payload is invalid.")
                }
            } else if editable.nativeFilePath != nil || editable.nativeSHA256 != nil {
                throw BundleError.invalidBundle("The native handwriting path and checksum must be provided together.")
            }
            if let backgroundPath = editable.backgroundFilePath, let backgroundChecksum = editable.backgroundSHA256 {
                guard backgroundPath == expectedRoot + ".background.png",
                      isSafeRelativePath(backgroundPath),
                      referencedPaths.insert(backgroundPath).inserted,
                      let backgroundData = extracted[backgroundPath],
                      sha256(backgroundData) == backgroundChecksum,
                      UIImage(data: backgroundData) != nil else {
                    throw BundleError.invalidBundle("The shared handwriting background image is invalid.")
                }
            } else if editable.backgroundFilePath != nil || editable.backgroundSHA256 != nil {
                throw BundleError.invalidBundle("The shared handwriting background path and checksum must be provided together.")
            }
        }
        let hasAnnotations = !manifest.annotations.isEmpty || !(manifest.editableAnnotations ?? []).isEmpty
        if manifest.includesLeaderAnnotations != hasAnnotations {
            throw BundleError.invalidBundle("The leader annotation flag does not match the included annotation files.")
        }
        let unexpected = Set(extracted.keys).subtracting(referencedPaths)
        guard unexpected.isEmpty else {
            throw BundleError.invalidBundle("The archive contains unrecognised files.")
        }
        return DecodedBundle(manifest: manifest, files: extracted)
    }

    static func portableHandwritingData(from drawing: PKDrawing, canvasSize: CGSize) throws -> Data {
        let width = max(1, canvasSize.width)
        let height = max(1, canvasSize.height)
        let strokes = drawing.strokes.enumerated().compactMap { index, stroke -> PortableStroke? in
            let path = stroke.path
            guard path.count > 0 else { return nil }
            var points: [PortableStrokePoint] = []
            points.reserveCapacity(path.count)
            for pointIndex in 0..<path.count {
                let point = path[pointIndex]
                points.append(PortableStrokePoint(
                    x: Double(point.location.x / width),
                    y: Double(point.location.y / height),
                    timeOffset: point.timeOffset,
                    sizeWidth: Double(point.size.width / width),
                    sizeHeight: Double(point.size.height / height),
                    opacity: Double(point.opacity),
                    force: Double(point.force),
                    azimuth: Double(point.azimuth),
                    altitude: Double(point.altitude)
                ))
            }
            let inkColor = stroke.ink.color
            var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 1
            if !inkColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha) {
                let converted = UIColor(cgColor: inkColor.cgColor)
                _ = converted.getRed(&red, green: &green, blue: &blue, alpha: &alpha)
            }
            let transform = stroke.transform
            let affine = [
                Double(transform.a), Double(transform.b), Double(transform.c), Double(transform.d),
                Double(transform.tx / width), Double(transform.ty / height)
            ]
            let mask = portableMaskCommands(from: stroke.mask?.cgPath, canvasSize: CGSize(width: width, height: height))
            return PortableStroke(
                id: "stroke-\(index + 1)",
                brush: String(describing: stroke.ink.inkType),
                color: PortableColor(
                    red: min(1, max(0, Double(red))),
                    green: min(1, max(0, Double(green))),
                    blue: min(1, max(0, Double(blue))),
                    alpha: min(1, max(0, Double(alpha)))
                ),
                creationTimeUnixSeconds: path.creationDate.timeIntervalSince1970,
                transform: affine,
                points: points,
                clippingMask: mask
            )
        }
        let document = PortableHandwritingDocument(
            format: portableHandwritingFormat,
            schemaVersion: portableHandwritingSchemaVersion,
            coordinateSpace: PortablePoint2D(x: Double(width), y: Double(height)),
            strokes: strokes
        )
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]
        return try encoder.encode(document)
    }

    static func makePKDrawing(fromPortableData data: Data, canvasSize: CGSize) -> PKDrawing? {
        guard let document = try? JSONDecoder().decode(PortableHandwritingDocument.self, from: data),
              validatePortableHandwriting(document) else { return nil }
        let width = max(1, canvasSize.width)
        let height = max(1, canvasSize.height)
        let strokes: [PKStroke] = document.strokes.compactMap { item in
            let points = item.points.map { value in
                PKStrokePoint(
                    location: CGPoint(x: CGFloat(value.x * Double(width)), y: CGFloat(value.y * Double(height))),
                    timeOffset: value.timeOffset,
                    size: CGSize(width: CGFloat(value.sizeWidth * Double(width)), height: CGFloat(value.sizeHeight * Double(height))),
                    opacity: CGFloat(value.opacity),
                    force: CGFloat(value.force),
                    azimuth: CGFloat(value.azimuth),
                    altitude: CGFloat(value.altitude)
                )
            }
            guard !points.isEmpty else { return nil }
            let inkType: PKInk.InkType
            switch item.brush.lowercased() {
            case "marker", "highlighter": inkType = .marker
            case "pencil": inkType = .pencil
            default: inkType = .pen
            }
            let color = UIColor(
                red: CGFloat(item.color.red),
                green: CGFloat(item.color.green),
                blue: CGFloat(item.color.blue),
                alpha: CGFloat(item.color.alpha)
            )
            let ink = PKInk(inkType, color: color)
            let path = PKStrokePath(
                controlPoints: points,
                creationDate: Date(timeIntervalSince1970: item.creationTimeUnixSeconds)
            )
            let values = item.transform
            let transform = CGAffineTransform(
                a: CGFloat(values[0]), b: CGFloat(values[1]), c: CGFloat(values[2]), d: CGFloat(values[3]),
                tx: CGFloat(values[4] * Double(width)), ty: CGFloat(values[5] * Double(height))
            )
            let mask = uiBezierPath(from: item.clippingMask, canvasSize: CGSize(width: width, height: height))
            return PKStroke(ink: ink, path: path, transform: transform, mask: mask)
        }
        return PKDrawing(strokes: strokes)
    }

    static func validatePortableHandwriting(_ document: PortableHandwritingDocument) -> Bool {
        guard document.format == portableHandwritingFormat,
              document.schemaVersion == portableHandwritingSchemaVersion,
              document.coordinateSpace.x.isFinite, document.coordinateSpace.y.isFinite,
              document.coordinateSpace.x > 0, document.coordinateSpace.y > 0,
              document.coordinateSpace.x <= 20_000, document.coordinateSpace.y <= 20_000,
              document.strokes.count <= 100_000 else { return false }
        var totalPoints = 0
        for stroke in document.strokes {
            totalPoints += stroke.points.count
            guard !stroke.id.isEmpty, stroke.id.count <= 128,
                  !stroke.brush.isEmpty, stroke.brush.count <= 64,
                  stroke.transform.count == 6,
                  stroke.transform.allSatisfy({ $0.isFinite && abs($0) <= 1_000 }),
                  stroke.creationTimeUnixSeconds.isFinite && stroke.creationTimeUnixSeconds > 0,
                  stroke.points.count > 0, stroke.points.count <= 200_000,
                  (0...1).contains(stroke.color.red), (0...1).contains(stroke.color.green),
                  (0...1).contains(stroke.color.blue), (0...1).contains(stroke.color.alpha),
                  stroke.points.allSatisfy({ point in
                      [point.x, point.y, point.timeOffset, point.sizeWidth, point.sizeHeight, point.opacity, point.force, point.azimuth, point.altitude].allSatisfy(\.isFinite)
                          && abs(point.x) <= 10 && abs(point.y) <= 10
                          && point.timeOffset >= 0 && point.timeOffset <= 100_000
                          && point.sizeWidth >= 0 && point.sizeHeight >= 0
                          && point.sizeWidth <= 2 && point.sizeHeight <= 2
                          && (0...2).contains(point.opacity) && (0...4).contains(point.force)
                  }),
                  stroke.clippingMask.count <= 100_000,
                  stroke.clippingMask.allSatisfy({ command in
                      ["move", "line", "quad", "cubic", "close"].contains(command.type)
                          && command.points.count <= 3
                          && command.points.allSatisfy({ $0.x.isFinite && $0.y.isFinite && abs($0.x) <= 10 && abs($0.y) <= 10 })
                  }) else { return false }
            guard totalPoints <= 1_000_000 else { return false }
        }
        return true
    }

    private static func portableMaskCommands(from path: CGPath?, canvasSize: CGSize) -> [PortablePathCommand] {
        guard let path else { return [] }
        let width = max(1, canvasSize.width)
        let height = max(1, canvasSize.height)
        var commands: [PortablePathCommand] = []
        path.applyWithBlock { elementPointer in
            let element = elementPointer.pointee
            func value(_ point: CGPoint) -> PortablePoint2D {
                PortablePoint2D(x: Double(point.x / width), y: Double(point.y / height))
            }
            switch element.type {
            case .moveToPoint:
                commands.append(PortablePathCommand(type: "move", points: [value(element.points[0])]))
            case .addLineToPoint:
                commands.append(PortablePathCommand(type: "line", points: [value(element.points[0])]))
            case .addQuadCurveToPoint:
                commands.append(PortablePathCommand(type: "quad", points: [value(element.points[0]), value(element.points[1])]))
            case .addCurveToPoint:
                commands.append(PortablePathCommand(type: "cubic", points: [value(element.points[0]), value(element.points[1]), value(element.points[2])]))
            case .closeSubpath:
                commands.append(PortablePathCommand(type: "close", points: []))
            @unknown default:
                break
            }
        }
        return commands
    }

    private static func uiBezierPath(from commands: [PortablePathCommand], canvasSize: CGSize) -> UIBezierPath? {
        guard !commands.isEmpty else { return nil }
        let path = UIBezierPath()
        func point(_ value: PortablePoint2D) -> CGPoint {
            CGPoint(x: value.x * Double(canvasSize.width), y: value.y * Double(canvasSize.height))
        }
        for command in commands {
            switch command.type {
            case "move": if let p = command.points.first { path.move(to: point(p)) }
            case "line": if let p = command.points.first { path.addLine(to: point(p)) }
            case "quad" where command.points.count == 2:
                path.addQuadCurve(to: point(command.points[1]), controlPoint: point(command.points[0]))
            case "cubic" where command.points.count == 3:
                path.addCurve(to: point(command.points[2]), controlPoint1: point(command.points[0]), controlPoint2: point(command.points[1]))
            case "close": path.close()
            default: break
            }
        }
        return path
    }

    private static func validDisplaySettings(_ settings: DisplaySettings?) -> Bool {
        guard let settings else { return true }
        return settings.rotationDegrees.isFinite && abs(settings.rotationDegrees) <= 5 &&
            settings.brightness.isFinite && (-100...100).contains(settings.brightness) &&
            settings.contrast.isFinite && (-100...100).contains(settings.contrast) &&
            settings.zoomScale.isFinite && (0.9...5).contains(settings.zoomScale) &&
            settings.panX.isFinite && abs(settings.panX) <= 100_000 &&
            settings.panY.isFinite && abs(settings.panY) <= 100_000
    }

    static func sha256(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    static func safeFilename(_ value: String) -> String {
        let forbidden = CharacterSet(charactersIn: "/\\:").union(.controlCharacters)
        let cleaned = value.components(separatedBy: forbidden).filter { !$0.isEmpty }.joined(separator: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return cleaned.isEmpty ? "Setlist" : String(cleaned.prefix(80))
    }

    private static func isSafeRelativePath(_ path: String) -> Bool {
        guard !path.isEmpty, !path.hasPrefix("/"), !path.contains("\\"), !path.contains(":" ) else { return false }
        let components = path.split(separator: "/", omittingEmptySubsequences: false)
        return components.allSatisfy { !$0.isEmpty && $0 != "." && $0 != ".." }
    }

    private enum StoredZIPWriter {
        private struct CentralEntry {
            let name: Data
            let crc: UInt32
            let size: UInt32
            let offset: UInt32
        }

        static func archive(files: [String: Data]) throws -> Data {
            guard !files.isEmpty, files.count <= Int(UInt16.max) else { throw BundleError.couldNotWrite }
            var totalExpanded = 0
            var output = Data()
            var central: [CentralEntry] = []
            for path in files.keys.sorted() {
                guard isSafeRelativePath(path), let content = files[path],
                      content.count <= 128 * 1024 * 1024, path.utf8.count <= Int(UInt16.max),
                      output.count <= Int(UInt32.max) else { throw BundleError.couldNotWrite }
                totalExpanded += content.count
                guard totalExpanded <= 512 * 1024 * 1024 else { throw BundleError.couldNotWrite }
                let name = Data(path.utf8)
                let crc = crc32(content)
                let size = UInt32(content.count)
                let offset = UInt32(output.count)

                append32(0x04034b50, to: &output)
                append16(20, to: &output)       // version needed
                append16(0x0800, to: &output)   // UTF-8 filename
                append16(0, to: &output)        // stored (no compression)
                append16(0, to: &output)        // time
                append16(0, to: &output)        // date
                append32(crc, to: &output)
                append32(size, to: &output)
                append32(size, to: &output)
                append16(UInt16(name.count), to: &output)
                append16(0, to: &output)        // extra length
                output.append(name)
                output.append(content)
                central.append(CentralEntry(name: name, crc: crc, size: size, offset: offset))
            }

            guard output.count <= Int(UInt32.max) else { throw BundleError.couldNotWrite }
            let centralOffset = UInt32(output.count)
            for entry in central {
                append32(0x02014b50, to: &output)
                append16(20, to: &output)       // version made by
                append16(20, to: &output)       // version needed
                append16(0x0800, to: &output)
                append16(0, to: &output)
                append16(0, to: &output)
                append16(0, to: &output)
                append32(entry.crc, to: &output)
                append32(entry.size, to: &output)
                append32(entry.size, to: &output)
                append16(UInt16(entry.name.count), to: &output)
                append16(0, to: &output)
                append16(0, to: &output)
                append16(0, to: &output)
                append16(0, to: &output)
                append32(0, to: &output)
                append32(entry.offset, to: &output)
                output.append(entry.name)
            }
            guard output.count <= Int(UInt32.max) else { throw BundleError.couldNotWrite }
            let centralSize = UInt32(output.count) - centralOffset
            append32(0x06054b50, to: &output)
            append16(0, to: &output)
            append16(0, to: &output)
            append16(UInt16(central.count), to: &output)
            append16(UInt16(central.count), to: &output)
            append32(centralSize, to: &output)
            append32(centralOffset, to: &output)
            append16(0, to: &output)
            return output
        }

        private static func append16(_ value: UInt16, to data: inout Data) {
            data.append(UInt8(value & 0xff))
            data.append(UInt8((value >> 8) & 0xff))
        }
        private static func append32(_ value: UInt32, to data: inout Data) {
            append16(UInt16(value & 0xffff), to: &data)
            append16(UInt16((value >> 16) & 0xffff), to: &data)
        }
        private static func crc32(_ data: Data) -> UInt32 {
            var crc: UInt32 = 0xffff_ffff
            for byte in data {
                crc ^= UInt32(byte)
                for _ in 0..<8 {
                    crc = (crc & 1) == 1 ? (crc >> 1) ^ 0xedb8_8320 : crc >> 1
                }
            }
            return ~crc
        }
    }
}

extension UTType {
    static var meloScoreSetlistBundle: UTType {
        UTType(exportedAs: "com.app.cch.meloscore.setlistbundle", conformingTo: .zip)
    }
}
