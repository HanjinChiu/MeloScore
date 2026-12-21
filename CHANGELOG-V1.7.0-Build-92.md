# MeloScore V1.7.0 — Build 92

## Changes

1. **Cleaner Shared Setlists folder names**
   - Newly imported Setlists are stored under a folder named after the Setlist.
   - Internal Setlist IDs are no longer appended to the visible folder name.
   - Repeated imports with the same Setlist name use `(2)`, `(3)`, etc. to avoid overwriting earlier imports.
   - Previously imported folders are left in place so existing score paths and handwriting references remain valid; the folder tree hides their recognised legacy 8-character ID suffix.
   - Name collision checks include those legacy display names, preventing duplicate-looking rows when the same Setlist is imported again.

2. **Automatic sidebar scrolling after Setlist import**
   - After import, the File Browser folder tree expands the parent folders as needed and scrolls the newly imported Setlist folder into view.
   - The folder tree remains manually scrollable when its contents exceed the available panel height.

3. **Expandable / collapsible folder trees**
   - Both the File Browser and Setlist Library folder trees now show a `+` control for folders that contain subfolders.
   - Expanded folders show a `−` control; tapping it collapses that branch.
   - Folders without subfolders do not show an expand/collapse control.
   - Folder trees continue to show folders only; score files and other files are not listed in the tree.

## Build settings

- Marketing version: `1.7.0`
- Build number: `92`
- Minimum iPadOS: `17.0`
- Bundle ID unchanged: `com.app.cch.meloscore`

## Validation

- Swift parser validation passed for all 14 Swift source files.
- Xcode project build number references updated and checked.
- A full iOS build and on-device interaction test were not run in this environment because Xcode / the iOS SDK is unavailable.
