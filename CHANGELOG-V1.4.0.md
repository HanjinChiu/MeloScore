# V1.4.0

Independent Setlist Library and Setlist Browser.

- Build 56: Split MeloScore and Setlist Library into independent browser roots, each with its own Trash, and add Setlist folder and drag/drop support. See `CHANGELOG-Build-56.md`.
- Build 57: Add named Setlist documents, New Setlist composer, nested Score Library selection, and Edit-mode removal/reordering of score references. See `CHANGELOG-Build-57.md`.
- Build 58: Fix missing Setlist reader bridge members and reduce SwiftUI view-builder type-checking complexity. See `CHANGELOG-Build-58.md`.


## Build 60 — Setlist MSCZ preloading and paging
- Fixed returning to the previous MSCZ track so it resumes at the final page after score layout and transposition are complete.
- Added sequential preloading and retained renderers for all MSCZ tracks in a Setlist; the reader opens after each MSCZ has parsed and rendered its first page.
- Switching tracks reuses the prepared WebView/MuseScore state; preloaded resources are released when leaving the Setlist.


## Build 62 — Setlist picker and transitions
- Score Library picker title background changed to white.
- Folder and score picker rows now respond to taps across the full cell width.
- Added directional horizontal slide transitions when moving between Setlist tracks.


## Build 63 — Setlist transition direction fix
- Fixed stale transition direction on the first track switch after reversing swipe direction by separating the direction update from the animated track replacement.
- Preserved normal left/right setlist navigation and previous/last-page resume behavior.


## Build 64 — Preserve MSCZ rendering when individual notes exceed the transposition range

- Fixed Setlist MSCZ rendering when a saved key differs from the original key.
- MuseScore Core can report a partial transposition when one or more notes would fall outside its supported MIDI pitch range (0–127). Previously this was treated as a fatal error, preventing the entire score from rendering.
- The viewer now keeps all successfully transposed notes, leaves only out-of-range notes at their original pitch, and continues to lay out and render the score.
- Source MSCZ files remain unchanged; the transposed score is still rebuilt from the original extracted score data.

Version: 1.4.0 (64)


## Build 65 — Saved Key post-load processing and two-page MSCZ page turns

- The Native viewer now lets the standard original-key MSCZ load, layout and initial SVG render finish before applying the Setlist Saved Key in a separate step. The Saved Key is applied before the viewer reports Ready. If that score-specific transposition fails, the original render remains visible and the stored Saved Key is not overwritten.
- Fixed MSCZ page turns so both the outgoing and incoming pages move simultaneously. Advancing slides the outgoing page left and brings the incoming page from the right; going backward slides the outgoing page right and brings the incoming page from the left. The transition stage is cleaned up after completion and settled before a rapid subsequent page turn.

Version: 1.4.0 (65)

## Build 67

- Restored Setlist MSCZ preload completion by fixing the page SVG helper scope and making viewport fitting fail-safe.
