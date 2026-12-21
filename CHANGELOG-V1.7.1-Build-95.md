# MeloScore V1.7.1 — Build 95

## Changes

1. **Shared Setlists is read-only**
   - Removed the Move to My Library operation. Shared Setlists content is never moved into My Library.
   - Shared Setlists files and folders no longer expose rename, menu-based delete, multi-select mutation, or swipe-to-trash controls.
   - The browser displays a Read-only hint. The supported transfer gestures are dragging an item to Trash, or dragging it into My Library to make a copy.
   - Dragging a Shared Setlists file or folder into My Library now copies it, including when dropped into a nested My Library folder.

2. **Restore items to their original folders**
   - MeloScore Trash records each trashed item's original path relative to the MeloScore root.
   - Recover restores files and folders to their original parent folder, recreating the parent folder when needed.
   - Shared Setlists items recover to their original location under `MeloScore/Shared Setlists`.
   - Name-conflict detection and the existing `_1`, `_2`, etc. recovery naming remain in place and are evaluated at the original destination.
   - Setlist Library Trash now uses the same original-folder behavior for Restore/Recover. Dragging an item out of Trash to a chosen folder continues to use that drop destination.
   - Items trashed by earlier builds without an origin record retain the legacy root-level recovery fallback.

3. **Setlist Trash confirmation wording**
   - Updated the prompt to: “Do you also want to move the shared scores to Trash?”

## Version
- Marketing version: 1.7.1
- Build: 95
- Minimum iPadOS: 17.0
- Bundle ID unchanged.

## Validation
- All Swift source files passed `swiftc -parse`.
- Xcode project file passed `plutil -lint`.
- Static checks verified Build 95 settings, read-only Shared Setlists controls, copy-on-drop behavior, both Trash origin manifests, original-path recovery, and the updated prompt.
- ZIP integrity checked after packaging.
- A full Xcode iOS build and on-device test were not available in this environment.
