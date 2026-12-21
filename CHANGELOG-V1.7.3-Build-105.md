# MeloScore V1.7.3 Build 105

## Fixed

### MSCZ handwriting alignment
- The MSCZ renderer now reports the actual on-screen SVG page rectangles after page layout and orientation changes.
- My Notes and Shared Notes use PencilKit canvases positioned and sized to the rendered SVG page, rather than the larger full-screen or half-screen slots.
- Existing Build 102–104 handwriting is migrated from the old slot coordinate space using the SVG page aspect ratio and the native viewer's page-cell padding/gap geometry.
- Subsequent one-page/two-page changes remap page-local drawings only between the measured old/new SVG sizes. Layout-only remapping does not overwrite the saved source drawing.

### Picture Viewer horizontal alignment
- The image WebView now reports the actual displayed image bounds, including the current horizontal fit/zoom/pan state.
- Picture handwriting canvases use the image's measured horizontal origin and width while retaining the previous full-height canvas, preserving the Picture Viewer's already-correct vertical alignment.
- Existing full-view Picture annotations are migrated by cropping the old horizontal letterbox area; new metrics are marked as page-local.

### Unchanged
- PDF Viewer rendering and its Build 104 PDF crop-box annotation path are left unchanged.

## Validation
- Swift parser check passed for all Swift source files.
- MSCZ JavaScript syntax check passed; the inline viewer script was checked separately.
- Xcode project build number updated to 105.
- ZIP archive integrity checked after packaging.
- A full iPadOS SDK build and on-device PencilKit verification remain required; they cannot be performed in this environment.
