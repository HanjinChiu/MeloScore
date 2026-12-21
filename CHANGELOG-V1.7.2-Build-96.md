# MeloScore V1.7.2 Build 96

## Library structure
- Kept the upper section heading as **MeloScore** and renamed the score-library root row to **My Library**.
- Renamed the score-side shared collection in the interface to **Shared Scores**. The existing on-disk `MeloScore/Shared Setlists` path is retained for compatibility with imported score assets and existing references.
- Renamed the Setlist Library root row to **My Setlists**.
- Added a dedicated **Shared Setlists** collection under Setlist Library.
- Added separate folder trees for Shared Scores and Shared Setlists.

## Shared Scores
- Shows the root title **Shared Scores** and subtitle **Scores Imported from Shared Setlists**.
- The empty state contains only its icon and **No Shared Items Here**.
- Added List / Thumbnail view controls and a red Trash selection action.
- Supports multi-select trash, drag-to-trash and swipe-to-trash in both list and thumbnail layouts.
- Shared score files and folders are read-only. Their contextual actions are **Copy to My Score** (files only) and **Move to Trash**; folders only offer **Move to Trash**.
- Added a **Select destination** sheet for Copy to My Score, with cancel, create-folder and confirm controls.
- Dragging Shared Scores items into My Library or one of its folders always copies; it never moves the shared original.

## Shared Setlists
- Added a separate Shared Setlists collection for imported shared snapshots.
- Existing shared snapshot documents from the older mixed Setlist Library layout are migrated to the new collection while preserving their relative folder structure. Corresponding Shared Scores files remain in their existing score-side location.
- Shared Setlists documents are read-only. A Setlist can be opened for viewing and **Create Personal Copy** is available from its action menu.
- Added a **Select destination** sheet for Create Personal Copy, with cancel, create-folder and confirm controls.
- Added Create Folder and red Trash selection actions, plus drag-to-trash and swipe-to-trash for shared Setlists and folders.
- Shared Setlist contextual actions are **Create Personal Copy** and **Move to Trash**. Shared folder actions are **Rename** and **Move to Trash**.
- Dragging a shared Setlist into My Setlists or a child folder creates a Personal Copy with independent track identities. Dragging a shared folder copies its folder structure and creates Personal Copies for its Setlists.
- The Shared Setlists system root itself is protected from rename, trash and drop operations.

## Trash prompt
- Updated the Setlist Trash confirmation message to: **Do you also want to move the shared scores to Trash?**

## Version
- Marketing version: `1.7.2`
- Build number: `96`
- Minimum deployment target remains iPadOS 17.

## Validation
- All Swift source files passed `swiftc -parse` syntax validation.
- `MeloScore.xcodeproj/project.pbxproj` and `Info.plist` passed `plutil -lint`.
- Static assertions for the release version and key requested UI/action strings passed.
- A full Xcode build and on-device iPadOS testing were not available in this environment. `swiftc -parse` validates syntax only; it does not replace an Xcode target build.
