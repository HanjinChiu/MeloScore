# V1.7.0 — Import Improvements, System Controls and Library Identity (Builds 90–92)

## Import and file handling
- Expanded import to individual files, folders, and ZIP archives, preserving supported files and relative folder structure.
- Added selective ZIP extraction, duplicate-name handling, import progress, and improved folder selection.
- Added support for opening .MSSET bundles from Files, with validation and import preview.

## Viewer settings and rebrand
- Added Keep Screen Awake and Bluetooth Page Turner support.
- Renamed the app and Playlist features to MeloScore and Setlist; updated the bundle identifier to `com.app.cch.meloscore`.

## Core Data identity model
- Added a local Core Data metadata store with six entities: `LibraryRecord`, `FolderRecord`, `ScoreRecord`, `SetlistRecord`, `TrackRecord`, and `AnnotationRecord`.
- Added stable Library, Folder, Score, Setlist, Track, and Annotation IDs, ownership/mode metadata, and explicit parent/track relationships.
- Each Setlist occurrence has its own Track ID. Repeated occurrences can reference the same physical Score ID while keeping independent Saved Keys, handwriting, and render-cache state.
- Saved Key is stored per Track ID; annotations are identified by Library, Score or Setlist/Track, page, and layer.
- Core Data stores identities and relationships only. Scores, Setlists, and handwriting remain in their existing file locations; Setlist JSON remains the portable document representation.
- The model is local-first. Optional cloud metadata fields are reserved for future compatibility; CloudKit/iCloud synchronization is not enabled.

## Navigation
- Improved folder-tree expansion, scrolling, and navigation to newly imported shared content.
