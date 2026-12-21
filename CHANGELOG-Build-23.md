# Build 23 — V1.1.1 Toolbar and CJK Filename Fixes

## Changes
- Replaced Upload Fonts navigation-bar actions with a custom header outside the system toolbar. The plus button and Edit/Done action are fully separate controls and cannot be merged into a shared iPadOS toolbar capsule.
- Kept a single outlined circular plus control and a separate text-only Edit/Done action.
- Added recovery for score filenames that were UTF-8 text incorrectly decoded as CP437, restoring Chinese names.
- Renamed bundled demo score assets to their correct Unicode filenames.
- Added a one-time startup migration for existing score files already stored in the app library.
- Normalized filenames on future file imports and drag-and-drop operations.
- Kept marketing version at 1.1.1 and incremented build number to 23.

## Version
- Marketing version: 1.1.1
- Build number: 23
