# Build 52 — Native drag-session lifecycle fix

- Removed the competing SwiftUI `LongPressGesture` that interfered with native drag recognition in Build 51.
- Replaced the List View and Thumbnails View drag source with UIKit `UIDragInteraction` hosted around the existing SwiftUI content.
- The native drag delegate shows the top Trash target when a drag session begins and hides it in `session:didEndWith:`, including cancelled/released-without-drop sessions.
- Kept the existing SwiftUI drop targets, folder drop handling, Trash drop handling, row swipe-to-trash, and item activation behaviour.
