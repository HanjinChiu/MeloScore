# Build 32 — Reader page transition polish

- Changed MSCZ page navigation from a perspective/3D turn to a flat horizontal slide animation in both directions.
- Updated the MSCZ reading surface to the same light-gray `#F2F3F5` backdrop used by the PDF reader, with each score SVG presented as a white sheet and subtle shadow.
- Improved PDF annotation synchronization: hide outgoing ink at the start of a horizontal page gesture and wait for PDFKit's page change plus a stable, motion-free view before loading the incoming page's saved drawing.
- Replaced the previous fixed short reveal delay with repeated settled-page checks, while preserving the no-page-change fallback at the first/last page.
- Marketing version remains 1.2.1; build number is 32.
