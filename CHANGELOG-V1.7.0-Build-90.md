## Fix 7

- Removed the Keep Screen Awake explanatory footer.
- Put Bluetooth Page Turner help text on separate lines.
- Fixed folder picker presentation by presenting the UIKit document picker directly, rather than wrapping it in a SwiftUI sheet.

# V1.7.0 Build 90

- Expanded MeloScore import to accept individual supported files, folders and general ZIP archives from the in-app file importer.
- Folder imports recursively scan subfolders, copy only supported score/document files, and preserve the relative folder structure. Unsupported files are ignored; empty folders with no supported files are not created.
- ZIP imports inspect the archive central directory first. If no supported file type is present, the archive is not decompressed. When supported files are found, only those entries are extracted and imported with their internal folder structure preserved.
- Duplicate folder and filename conflicts are resolved with a numbered suffix rather than overwriting existing library content.
- Registered the system ZIP archive type as an alternate document type in Info.plist. Opening a `.zip` from Files or another app imports its supported contents into the current MeloScore folder rather than opening the ZIP as a score.
- Added Viewer settings: **Keep Screen Awake** (default On) prevents automatic idle sleep while a score or Setlist is open; **Bluetooth Page Turner** (default Off) accepts standard HID keyboard commands from a paired Bluetooth page-turner.
- Bluetooth page-turn commands supported: Right/Down/Page Down/Space for next; Left/Up/Page Up for previous. PDF/TIFF uses the existing native page-turn animation; MSCZ/MSCX uses the viewer's page navigation; Setlist boundaries move to the adjacent score where supported.
- Existing rendering, playback, Mixer, handwriting and Setlist data formats are retained.

Notes:
- Bluetooth page-turner support is for pedals/remotes that present themselves to iPadOS as a keyboard. This build does not provide Bluetooth scanning or pairing controls; pair the device in iPad Settings first.
- ZIP extraction uses the app's native ZIP implementation and supports Stored and Deflate entries. ZIP64, encrypted entries and other compression methods are not supported. The existing per-entry and aggregate extraction safety limits remain in force.

Version: 1.7.0 (90).

Build 90 compiler fix: Rewrote the two SettingsView sections using explicit SwiftUI content/header/footer closures to avoid Section initializer inference errors. Settings defaults and labels are unchanged.


## Build 90 Fix 2

- Split folder import from file/ZIP import. The folder action opens a folder-only system picker, supports selection checkmarks/multiple selected folders, and labels the confirmation action **Import**.
- Added a visible import progress banner. Folder scanning reports an indeterminate phase followed by per-file copy progress; ZIP extraction reports per-entry decompression progress followed by file-writing progress.
- ZIP import now removes a duplicate single top-level folder when its name matches the ZIP archive name, avoiding an extra `Archive/Archive/...` level while preserving the remaining internal directory structure.
- File Browser sorting now compares visible filename first and extension second. A stable English POSIX collation puts Latin names before CJK names and uses numeric ordering for numbered filenames.
- Stabilized File Browser List rows at a consistent 66-point height and replaced the per-row UIKit hosting container with native SwiftUI drag handling. Folder drop targets and swipe-to-Trash behavior remain available.
- Removed the redundant “Default: On/Off” phrases from the two Settings footers.
- Reworked Bluetooth page-turn input to inspect physical HID press key codes directly: Right/Down/Page Down/Space turn forward; Left/Up/Page Up/Return/Enter turn backward.
- Keep Screen Awake behavior and all existing score rendering, playback, Setlist and handwriting features remain unchanged.

Validation: all changed Swift files passed Swift syntax parsing. Native ZIP extraction was compiled and exercised against a test archive containing nested supported files and an unsupported text file; supported-file detection, selective extraction and per-entry progress callbacks passed. A full iPadOS Xcode build and physical iPad tests are still required.

## Build 90 Fix 3

- Fixed Swift compiler errors caused by import progress callbacks being captured by escaping closures.
- Marked the top-level import progress callback as `@escaping @Sendable` and the folder/ZIP progress callbacks as `@escaping`, matching their use by the file coordination, ZIP extraction and per-file copy progress handlers.
- Import behavior, progress values, UI and app version/build numbers are unchanged.

Validation: `ScoreLibraryStore.swift` passed Swift frontend syntax parsing and the Xcode project file passed `plutil` validation. A full iPadOS Xcode build still needs to be run in Xcode on macOS.

### Fix 4 — FileBrowserView drag callback arguments
- Restored the required `onDragBegan` and `onDragEnded` closure arguments at the `BrowserListRow` and `BrowserThumbnailCard` construction sites.
- Kept the existing drag source component API and behavior unchanged.


### Fix 5 — BrowserListRow initializer arguments
- Removed the `onDragBegan` and `onDragEnded` arguments from the `BrowserListRow` call. The list-row implementation uses SwiftUI `.onDrag` directly and its initializer does not declare those callbacks.
- Kept both callbacks on `BrowserThumbnailCard`, which still uses `LibraryDragSourceContainer` and requires them.
- Kept `onDropCompleted` on `BrowserListRow`; no list drag/drop behavior was otherwise changed.

Validation: `FileBrowserView.swift` passed Swift frontend syntax parsing. Full iPadOS Xcode build and device testing remain necessary.

## Build 90 Fix 6 — MeloScore and Setlist naming

- Rebranded the application, Xcode project, target, shared scheme, app entry point, and app-owned source/resource references to **MeloScore**.
- Changed the bundle identifier to `com.app.cch.meloscore`.
- Renamed the app's Playlist feature, Swift identifiers, source filenames, documentation, and storage naming to **Setlist**.
- Renamed local Setlist documents to `.setlist` and exported Setlist bundles to `.MSSET` with the MeloScore Setlist UTI.
- Consolidated score/document and ZIP import under one **Import** menu, with separate choices for files/ZIP and folder.
- Folder import now uses `UIDocumentPickerViewController` in folder-selection mode so the selected folder itself is returned for recursive import.
- Updated the Bluetooth Page Turner help text to list the supported next-page and previous-page keys. The already-working Bluetooth key handling was preserved.
- Kept Keep Screen Awake behavior and its existing explanatory text unchanged because the replacement sentence was not present in the request.
