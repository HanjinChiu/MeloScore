# Build 60 — V1.4.0

## Setlist MSCZ playback and preloading
- Fixed MSCZ backward-boundary navigation: the requested final page is applied only after MuseScore has finished parsing, layout, and any initial transposition.
- Added sequential Setlist preloading for all MSCZ tracks. Each score is parsed, laid out, and its first SVG page rendered before the reader opens; a progress indicator is shown during preparation.
- Retained the prepared WKWebView and MuseScore state per MSCZ track for the Setlist session. Switching to a track reattaches its preloaded renderer instead of re-extracting and reloading the score.
- Restored cached page/transposition/tempo state to the newly presented native bridge, preserving Setlist handwriting on the active page.
- Stopped MSCZ playback/metronome when switching away from a track and release cached Setlist renderers when leaving the Setlist.

Build number: 60
