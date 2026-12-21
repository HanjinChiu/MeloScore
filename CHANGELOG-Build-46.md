# Build 46 — File Browser Drag API Fix

- Fixed both SwiftUI drag source modifiers in `FileBrowserView.swift` by using the closure form `.onDrag { onDrag() }` rather than the unsupported `perform:` argument label.
- Kept the existing drag item provider and Trash drop-target behavior unchanged.
- App version: 1.3.0; build: 46.
