# V1.2.1 — Document Viewing and Handwriting (Builds 27–38)

## Document support
- Added PDF, PNG, JPG, JPEG, GIF, HEIC, TIF, and TIFF support to the library and viewer.
- Added page-by-page horizontal navigation for multi-page PDF and TIFF documents, with fit-to-page viewing.
- Kept visual-document viewing separate from score playback and transposition controls.

## Handwriting
- Added PencilKit handwriting to MSCZ/MSCX scores and supported visual documents, with Apple Pencil and finger input.
- Added pen, highlighter, stroke and area erasers, colour selection, and adjustable eraser size.
- Saved annotations independently by source file and page, with automatic saving during page changes and when leaving handwriting mode.
- Added support for separate personal drawings on each page and retained migration for earlier annotation files.
- Synchronized handwriting visibility and persistence with manual and playback-driven score page changes.

## Navigation and reliability
- Added consistent horizontal page transitions for scores and PDFs, including handling for cancelled swipes and rapid consecutive page turns.
- Improved page-turn rendering and annotation alignment so incoming and outgoing pages retain their correct scale and saved handwriting.
- Fixed MSCZ page-drag handling and PDF page-transition sizing.

## UI
- Consolidated handwriting-toolbar and reader presentation refinements.