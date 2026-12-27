# V1.7.0 — Import Improvements, System Controls and Library Identity (Builds 90–92)

## Import and file handling
- Expanded import to individual files, folders, and ZIP archives.
- Folder and ZIP imports recursively retain supported files and their relative folder structure while ignoring unsupported files.
- Added safe, selective ZIP extraction, duplicate-name handling, import progress, and improved folder selection.
- Added support for opening .MSSET Setlist bundles from Files, with validation and import preview in the Setlist Library.
- Improved folder-tree refresh after shared imports and made document-picker handoff more reliable.

## Viewer settings
- Added Keep Screen Awake to prevent the display from sleeping while a score or Setlist is open.
- Added Bluetooth Page Turner support for compatible HID keyboard pedals and remotes, including navigation across score pages and Setlist tracks.

## MeloScore rebrand
- Renamed the app and its Playlist features to MeloScore and Setlist.
- Updated the bundle identifier to `com.app.cch.meloscore` and standardized Setlist documents and bundle naming.

## Core Data identity model (Build 91)

Added a local Core Data metadata store at `Library/Application Support/MeloScore/MeloScore.sqlite`. It stores identifiers and relationships; score files, Setlist documents, and PencilKit drawings remain ordinary files in their existing locations.

### Data entities
| Entity | Identity and key relationships | Purpose |
|---|---|---|
| `LibraryRecord` | Library ID, schema version, optional cloud-link metadata | Identifies the local MeloScore Library. |
| `FolderRecord` | Folder ID, Library ID, domain, relative path, parent Folder ID | Represents the independent Score Library and Setlist Library folder trees. |
| `ScoreRecord` | Score ID, Library ID, folder ID, filename, relative path, content hash | Identifies one physical score in the Library. |
| `SetlistRecord` | Setlist ID, Library ID, owner Library ID, folder ID, mode, source Setlist ID, structure revision | Stores Setlist identity, ownership, mode, and folder relationship. |
| `TrackRecord` | Track ID, Library ID, Setlist ID, Score ID, position, transposition semitones | Represents one occurrence of a score inside a Setlist. |
| `AnnotationRecord` | Annotation ID, Library ID, Score ID, Setlist ID, Track ID, page number, layer, relative path | Identifies a page-specific annotation and its layer. |

### Identity and repeated-track behaviour
- The persistent Library ID identifies a local Library, not a physical iPad, and does not require an iCloud account.
- Each physical score has a stable Score ID. Renaming or moving a score through MeloScore updates its relative path while retaining its Score ID.
- Each folder has a stable Folder ID and parent relationship; its domain distinguishes the Score Library from the Setlist Library.
- Each Setlist has a stable Setlist ID, an owner Library ID, and a mode: `personal`, `sharedSnapshot`, or `personalCopy`.
- Each occurrence of a score in a Setlist has its own Track ID. Multiple tracks can reference the same physical Score ID while retaining independent positions, transposition settings, annotation identities, and render-cache state.
- Saved Key/transposition is stored per Track ID, not per physical score.
- A Setlist annotation is identified by `(libraryID, setlistID, trackID, pageNumber, layer)`; a standalone score annotation is identified by `(libraryID, scoreID, pageNumber, layer)`.
- Consequently, the same song can appear twice in one Setlist using one physical score file but different Track IDs, keys, and handwriting.

### Existing file storage
Core Data is a metadata index; the existing file layout remains unchanged:
- Scores: `Documents/MeloScore/`
- Setlists: `Documents/Setlist Library/`
- Personal handwriting: `Library/Application Support/ScoreAnnotations/`
- Shared Setlist handwriting: `Library/Application Support/LeaderSharedAnnotations/`
- Image-adjustment settings: `Library/Application Support/ScoreImageAdjustments/`

Setlist JSON remains the portable document representation and carries Setlist IDs, Track IDs, Score IDs, per-track transpositions, ownership, mode, and structure revision. Core Data maintains the local metadata index and relationships.

### Local-first and future cloud compatibility
- Build 91 remains local-first. The optional `cloudLibraryID` and `cloudSyncEnabled` fields are reserved metadata only; no CloudKit container or iCloud synchronization is enabled.
- The model uses optional attributes and no uniqueness constraints to reduce friction for a possible future CloudKit-backed evolution. A future migration would still require model/version planning, conflict handling, and iCloud capability configuration.

## Library navigation
- Improved folder-tree expansion, scrolling, and navigation to newly imported shared content.

## UI
- Consolidated Settings help text and folder-picker presentation refinements.