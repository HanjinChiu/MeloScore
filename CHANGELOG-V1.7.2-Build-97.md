# MeloScore V1.7.2 Build 97

## Changes

1. **Adaptive Sidebar row widths**
   - Sidebar tree rows now use the available column width minus the existing horizontal margins as their default width.
   - Long folder names can widen the content naturally; all rows share the resulting content width.
2. **Conditional sidebar scrolling**
   - Horizontal scrolling is enabled only when the sidebar content is wider than its visible panel.
   - Vertical scrolling is enabled only when the expanded folder tree is taller than its visible panel.
   - When all rows fit, the sidebar does not scroll.
3. **Move Shared Setlist items within Shared Setlists**
   - Shared Setlist files and folders can now be dragged between folders inside the Shared Setlists collection.
   - Moving shared content within that collection preserves the shared item rather than creating a Personal Copy.
   - Dragging shared Setlists/folders into My Setlists continues to create Personal Copies; the shared originals are not moved.

## Validation

- All Swift source files passed `swiftc -parse`.
- Xcode project version/build settings and plist syntax were checked.
- Archive integrity was checked with `unzip -t`.
- A full Xcode/iPadOS build and real-device interaction test were not available in this environment.
