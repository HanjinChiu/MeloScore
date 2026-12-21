# V1.5.0 Build 78

## Handwriting tools
- Added Undo and Redo controls below the quick-colour slots and above the clear controls.
- Undo/Redo operate on the active handwriting layer (My Notes or Shared Notes) using PencilKit's native undo manager.
- Undo history is cleared when the displayed page/drawing is replaced so actions do not leak between pages.
- The same `ScoreViewerScreen` toolbar and PencilKit canvases are used by standalone score viewing and Setlist score viewing.

## Colour picker
- Added a `Colour` popover with the 16 colours and 8-by-2 arrangement from the supplied reference image.
- Retained four quick-colour slots. Tapping a different slot switches to it; tapping the already-selected slot opens the full palette.
- The selected palette colour is marked with a surrounding ring. Pen and Highlighter use the active colour; Highlighter keeps its existing translucent marker treatment.

## Scope
- No changes to MSCZ/PDF transition durations or their existing Shared Handwriting transition integration.
- Marketing version remains 1.5.0; build number is 78.
