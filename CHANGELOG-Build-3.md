# Build 3 — File Browser Actions and English UI

## Changes

- Removed the **Add to Play List** button from thumbnail cards. Dragging a score into the Play List remains supported.
- Added a native ellipsis action menu for files and folders in List view, Thumbnail view, and the folder tree.
- Added rename operations for files and folders.
  - Score file extensions (`.mscz` / `.mscx`) are preserved.
  - Duplicate names and invalid path names are rejected.
  - Renaming a folder updates the selected folder and any setlist paths beneath it.
- Added delete operations with a destructive confirmation.
  - Deleting a folder also deletes its contents.
  - The library root cannot be renamed or deleted.
  - Setlist entries inside a deleted file/folder are removed.
- Converted all fixed in-app labels, alerts, empty states, and status messages to English.
- Bundled test score titles with Chinese source names are shown using English display titles; the underlying file names remain unchanged.
- Increased the app build number to 3. App marketing version remains `0.0.0`.

## Validation

- Swift source syntax parsing.
- Xcode project and Info.plist format validation.
- Test score bundle presence and ZIP integrity.

A native Xcode build and on-device interaction test still need to be run in Xcode on macOS.
