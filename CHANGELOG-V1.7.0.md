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
- Updated the bundle identifier to com.app.cch.meloscore and standardized Setlist documents and bundle naming.

## Core Data
- Added a local Core Data metadata store with stable Library, Score, Folder, Setlist, Track, and Annotation IDs.
- Added persistent ownership and Setlist relationships, with per-track Saved Keys and separate handwriting identity for repeated occurrences of the same score.
- Kept score files, Setlist documents, and handwriting files in their existing storage locations; Core Data stores identity and relationships only.
- Added compatibility handling for existing library metadata and image-adjustment settings.

## Library navigation
- Improved folder-tree expansion, scrolling, and navigation to newly imported shared content.

## UI
- Consolidated Settings help text and folder-picker presentation refinements.