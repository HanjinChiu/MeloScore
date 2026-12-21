# MeloScore V1.7.3 Build 107

## Fixes

- Fixed MSCZ secondary/even-page remapping so a newly visible right-hand page is never transformed using the previous left-page canvas dimensions.
- MSCZ page layout selection now uses the pages actually reported by the renderer, selecting the odd-numbered page as the spread anchor when both pages are visible.
- When an MSCZ page's actual SVG size changes, save it using that page's own previous frame size and reload it from its page-specific metrics rather than repeatedly transforming an already-transformed in-memory drawing.
- Preserve a departing secondary page using its own last-saved canvas metrics when it is removed from the current layout.
- Retain the Build 106 ability to draw on the right-hand page in two-page mode.
- Picture Viewer and PDF Viewer display/coordinate paths are unchanged.

## Validation

- Source-level project checks performed; full Xcode/iPadOS build and on-device PencilKit verification are still required.
