# V1.4.0 Build 56

## Independent Setlist Browser
- Added a separate Setlist Library in Documents, independent from the MeloScore file library and its Trash.
- Updated the sidebar to show MeloScore and Setlist Library sections with music-note icons.
- Selecting either root folder switches the right-hand browser between MeloScore File Browser and Setlist Browser.
- Setlist Browser is List View only and provides Add Folder, Add Setlist (add score references), and Setlist Trash. Import and Settings are not shown.
- Setlist score entries are lightweight `.scorelink` references to original MeloScore files; source files are not copied, moved, or deleted.
- Added drag-and-drop to move setlist folders/links, accept MeloScore files as setlist links, and move setlist items to the separate Setlist Trash.
- Setlist Trash supports recover and permanent removal without affecting the original MeloScore Trash.

## Cross-Library Trash Drop Routing
- Both the upper MeloScore Trash row and lower Setlist Trash row now accept internal file URL drops from either library.
- Drop destination is selected by the dragged item's owning library, not by which Trash row receives the drop.
- MeloScore files/folders are moved into `MeloScore/.Trash`; Setlist folders and `.scorelink` entries are moved into `Setlist Library/.Trash`.
- After a successful drop, the matching browser is selected and its own Trash folder is shown.
- Setlist score-link files remain independent references; moving one to Setlist Trash never moves or deletes the original MeloScore file.

## Setlist Trash Restore and Drag-Out
- Added a Setlist Trash toolbar Restore mode for multi-select restoration, while keeping the per-item Restore action.
- Setlist Trash content can now accept a drop and restore the dragged item to the Setlist Library root.
- Setlist Trash entries can be dragged directly onto the root or any Setlist folder in the sidebar tree; the item is moved out of `.Trash` into the selected destination folder.
- Restoring uses unique destination names if an item with the same name already exists.
- Changed Empty Setlist Trash confirmation from a confirmation bubble/dialog to a standard centered alert with explicit Cancel and destructive Empty Trash actions.
- Restore and drag-out operations move only Setlist folders / `.scorelink` references. Original MeloScore files remain untouched.
