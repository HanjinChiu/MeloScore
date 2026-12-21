# V1.2.1 — Build 28

- Added PencilKit handwriting overlay to MSCZ/MSCX score pages as well as visual documents.
- Handwriting drawings are persisted independently per page and per source file; page changes save the outgoing page and restore the incoming page.
- Added PDF and multi-frame TIFF page-by-page horizontal presentation for documents with more than two pages.
- Added TIFF/TIF import types.
- Updated handwriting controls to white circular buttons with outlined borders.
- Eraser single tap reuses the previously selected erase mode; double tap opens the eraser mode and size popover.
- Ink palette is vertical (blue, red, black, green); selecting highlighter switches to its yellow, green, blue, red palette.
- Save displays a confirmation alert; Clear All removes annotations for all known pages of the current document.
- Pencil-only drawing follows the iPadOS Pencil-only drawing preference; otherwise finger input remains enabled.
