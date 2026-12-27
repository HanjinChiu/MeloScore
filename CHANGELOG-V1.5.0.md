# V1.5.0 — Setlist Sharing and Portable Handwriting (Builds 70–81)

## Setlist sharing
- Added the .MSSET Setlist Bundle format for sharing a Setlist together with its score files, track order, Score IDs, Saved Keys, image adjustments, and optional shared handwriting.
- Added bundle export, import preview, validation, and rollback-safe import. Existing Setlists and score files are not overwritten.
- Added support for opening .MSSET files from Files and other apps, including cold-launch document handoff. Legacy .scorebundle bundles remain importable.
- Added file checksums, ZIP path validation, duplicate-entry checks, and archive-size limits.
- Added stable Setlist and Score identities so shared tracks and repeated score occurrences retain their relationships.

## Shared handwriting
- Added separate private and shared handwriting layers. Shared annotations can be exported with a Setlist without including the sender's private notes.
- Introduced portable, platform-neutral Stroke JSON data with PNG previews, while retaining optional native PencilKit drawings for iPad.
- Kept legacy PNG-only shared annotations compatible. Shared annotation data remains separate from private handwriting and from the sender's original files.
- Added local shared-note erasing, Undo/Redo, pen colour selection, and pen thickness settings.

## Viewer and loading
- Improved Setlist loading by preparing the first visible MSCZ score before opening the reader and preparing remaining scores in the background.
- Improved shared-handwriting synchronization with MSCZ, PDF, and Setlist track transitions.

## UI
- Consolidated annotation toolbar, colour picker, and Setlist sharing interface refinements.