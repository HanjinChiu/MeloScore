# MeloScore V1.5.0 — Build 77

Based on the V1.5.0 Build 76 project.

## Handwriting workflow

- Changed the Shared Handwriting layer selector into an **Erase from** selector inside the Eraser Mode popover. It is shown only when the imported Shared Notes layer contains editable PencilKit or portable Stroke data.
- Shared Notes are now erase-only. The Shared Notes PencilKit canvas always uses `PKEraserTool` and only accepts input while the Eraser tool is active and **Shared Notes** is selected. Pen and Highlighter can never write to the shared layer.
- Selecting Pen or Highlighter automatically switches the eraser target back to **My Notes**. Selecting an ink colour while the eraser is active also switches back to My Notes before activating Pen.
- Leaving handwriting mode, entering handwriting mode afresh, or opening Image Adjustment resets the eraser target to My Notes. The current target is saved before the switch so edits to either layer are preserved.
- Renamed the state and enum to `annotationEraseTarget` / `AnnotationEraseTarget` to express that this selector chooses only the erase destination, not a writable drawing layer.

## Page transition

- No page-transition changes were necessary. Build 76 already connects the MSCZ Viewer page-turn start callback to the native Shared Handwriting overlay and uses the existing 0.30-second MSCZ slide. PDF page turns already use the 0.35-second transition callback. These implementations and timings are retained unchanged.

## Validation

- Swift source syntax parsing performed for all application Swift files.
- Confirmed the handwriting toolbar no longer contains a general My Notes / Shared Notes selector; the only layer selector is inside the Eraser Mode popover.
- Confirmed the shared PencilKit canvas is configured only with `PKEraserTool` and hit testing is restricted to Eraser + Shared Notes selection.
- Checked the Xcode project build number is 77 and marketing version remains 1.5.0.
- Full Xcode build and physical-device handwriting interaction tests require macOS/Xcode and were not available in this environment.
