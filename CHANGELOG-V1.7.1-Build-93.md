# MeloScore V1.7.1 — Build 93

## Folder Tree improvements

- Increased vertical spacing between folder rows in the MeloScore and Setlist Library sidebars to make the folder hierarchy easier to scan.
- Enabled two-axis scrolling in both sidebar folder trees. Folder labels keep their intrinsic width rather than using middle truncation, so long names can be read by scrolling horizontally.
- Promoted **Shared Setlists** to a dedicated system collection beside the normal MeloScore folder tree and Trash. It is no longer included in the user folder tree's alphabetical folder ordering or listed as a regular folder at the Library root.
- The Shared Setlists collection is treated as a protected import area: users cannot create folders there, rename imported items, or move them to Trash from that area.
- Added **Copy to My Library** and **Move to My Library** actions for Shared Setlists items, available from the item action menu and multi-selection toolbar.
  - Copy leaves the imported Shared Setlist assets untouched and copies the selected item into the user's Library.
  - Move transfers the selected item into the user's Library and updates Core Data score/folder paths plus persisted Setlist score references.
- Import completion can still scroll the sidebar to the dedicated Shared Setlists system row.

## Version

- Marketing version: `1.7.1`
- Build number: `93`
- Minimum deployment target remains iPadOS 17.0.
- Bundle identifier remains `com.app.cch.meloscore`.

## Validation

- All Swift source files passed `swiftc -parse` syntax parsing in the available environment.
- Project version settings and Info.plist were validated.
- The project archive was integrity-tested after packaging.
- A full Xcode/iPadOS build and on-device runtime test were not available in this environment.
