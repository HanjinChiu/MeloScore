# MeloScore V1.7.3 Build 104

## Fixed

### PDF handwriting alignment between single-page and two-page layouts
- PDF handwriting canvases now use the actual PDF crop-box rectangles reported by PDFKit, instead of assuming each page fills a full-screen or half-screen slot.
- Both My Notes and editable Shared Notes are positioned and sized to the rendered page rectangle in single-page and two-page layouts.
- Existing Build 102 annotation metrics are migrated in memory by mapping from the fitted page area inside the old canvas to the current PDF page rectangle.
- New PDF handwriting metrics are marked as page-rectangle based, so later layout changes scale page-local drawings without adding viewport margins or repeatedly applying layout offsets.
- The layout-remap step itself no longer writes converted drawings back to disk. Normal save and page-transition paths continue to save drawings in the current page-local coordinate basis.
- The page-layout callback waits for PDFKit's current crop-box geometry before loading a newly displayed page's handwriting, avoiding temporary full-screen coordinate mapping during rotation.

## Validation
- Swift parser check passed for the modified `ScoreViewerScreen.swift` and all Swift source files in the project.
- Xcode project version updated to build 104.
- ZIP archive integrity checked after packaging.
- A full iPadOS SDK build and on-device PencilKit verification remain required; they cannot be performed in this environment.
