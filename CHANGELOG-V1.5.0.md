# V1.5.0 — Setlist Sharing and Portable Handwriting (Builds 70–81)

## Setlist sharing
- Added the .MSSET Setlist Bundle format, including score files, track order, IDs, Saved Keys, image adjustments, and optional shared handwriting.
- Added bundle export, import preview, validation, rollback-safe import, checksums, ZIP path validation, and duplicate-entry checks.
- Added support for opening bundles from Files and other apps, including cold-launch handoff; legacy .scorebundle bundles remain importable.

## Shared handwriting
- Separated private and shared handwriting layers so shared exports do not include private notes.
- Added portable Stroke JSON data with PNG previews, while retaining optional native PencilKit drawings on iPad.
- Added shared-note erasing, Undo/Redo, pen colour, and thickness controls.

## Viewer and loading
- Improved Setlist preloading and shared-handwriting synchronization across MSCZ, PDF, and track transitions.
