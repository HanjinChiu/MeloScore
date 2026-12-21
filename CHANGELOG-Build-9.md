# Build 9

## Fix: same-name recovery alert
- Consolidated all app-level alerts (ordinary notices, recovery name conflicts, and Empty Trash confirmation) into one root-level SwiftUI alert presenter in `ContentView`.
- Removed competing `.alert` presenters from the file browser and contextual item menu. New Folder and Rename now use native editor sheets.
- Recover invoked from an item context menu defers its conflict alert by 350 ms so the menu can dismiss first; multi-select Recover presents immediately.
- Confirming a name conflict clears the alert, waits for dismissal, then revalidates and moves the selected items, appending `_1`, `_2`, `_3` as needed without overwriting.

Version remains `0.0.0`; build number is `9`.
