# Build 54

- Fixed the FileBrowserView root `.onDrop` compile error by explicitly supplying `isTargeted: nil` to select the closure-based drop API.
- Kept the existing file URL drop behavior and all sidebar Trash/folder drop targets unchanged.
