# Build 38 — PDF page transition scale consistency

- Fixed the PDF page-turn zoom pulse by using page-only PDFPage thumbnails for both outgoing and incoming pages.
- Both page images now use the exact visible page rectangles reported by PDFView, including the destination page rectangle after fit-to-page layout.
- The existing 300 ms horizontal slide, threshold swipe behaviour, annotation synchronization, and all other Build 37 features remain unchanged.
- Marketing version remains 1.2.1; build number is 38.
