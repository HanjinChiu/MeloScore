# Build 4 — Trash and Recovery

## Added
- Added a persistent **Trash** destination in the left sidebar, represented by a red trash icon.
- Added multi-selection from both List and Thumbnail views using the red toolbar trash button.
- Added a confirmation step before moving selected files and folders into Trash.
- Added **Empty Trash** with the confirmation title `Permanent Delete` and the requested message.
- Added multi-select **Recover** in Trash; recovered items are moved directly to the MeloScore root.
- Added title-only success notices: `Folder trashed.`, `Files trashed.`, and `Items trashed.`

## Changed
- Delete is now a reversible move to the hidden `Documents/MeloScore/.Trash` directory.
- Permanent deletion occurs only through **Empty Trash**.
- The per-item action menu now contains **Rename** only; Delete is handled through multi-selection.
- Trash is hidden from the normal folder tree and shown as a dedicated pinned sidebar row.
- Setlist entries are removed when their score is moved to Trash.
- App build number is now 4. Marketing version remains 0.0.0.

## Platform
- Minimum deployment target remains iPadOS 17.0.
