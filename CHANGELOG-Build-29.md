# V1.2.1 — Build 29

- Fixed per-page MSCZ／MSCX annotation persistence by replacing the long hexadecimal path filename with a fixed-length SHA-256 key.
- Added migration support to read and move handwriting sidecar files created by the Build 28 filename scheme.
- Save confirmation now appears only after the handwriting data is written successfully; write failures show an error alert instead of a false success message.
- PDFs now consistently use PDFKit page-by-page horizontal navigation, rather than falling back to WKWebView vertical scrolling based on a page-count threshold.
- Multi-page PDF/TIFF page changes save the outgoing page annotation and load the destination page annotation independently.
- PDF zoom and pinch scaling are locked to fit-to-page.
- The page indicator is displayed at the top-right for PDF/TIFF page viewers, matching the score viewer.
- Centered the four handwriting colour controls.
- Changed eraser interaction to a first tap to activate the previous erase mode and a second tap to open its settings bubble on the right side.
- Added TIF/TIFF to the library import allow-list and updated unsupported-file alert title to “File not supported.”
