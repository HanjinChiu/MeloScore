# Build 53 — Sidebar Trash Drop Target

- Removed the temporary Trash overlay at the top of the file browser to keep the first row unobstructed.
- Added a native SwiftUI drop target to the existing red Trash row in the left Folder List.
- List View and Thumbnails View items can be dragged directly onto the Sidebar Trash row and moved into the app Trash.
- Removed temporary drag-state presentation; a long-press without movement no longer displays a red overlay.
- Preserved the UIKit `UIDragInteraction` drag source, folder drop targets, swipe-to-trash, and regular file drops.
