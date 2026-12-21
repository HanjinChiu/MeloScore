# Build 65 — Saved Key post-load processing and two-page MSCZ page turns

- Changed the Native MSCZ load sequence: MuseScore now completes the normal original-key parse, layout and initial SVG render before the Setlist Saved Key is read and applied in a separate step. The viewer reports Ready only after the final page has been committed to WebKit. If score-specific transposition fails, the valid original-key render remains available and the stored Saved Key is not overwritten.
- Fixed MSCZ page transitions to animate both sheets together. Advancing moves the outgoing page left while the incoming page enters from the right; returning moves the outgoing page right while the incoming page enters from the left. Rapid consecutive turns first settle the active transition so the latest incoming page becomes the next outgoing page.
- Preserved the existing renderer, source MSCZ files, Setlist navigation and Build 63 track transition behavior.

Version: 1.4.0 (65)
